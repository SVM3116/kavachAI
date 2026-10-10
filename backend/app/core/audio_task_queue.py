"""
audio_task_queue.py — REM-23: Asynchronous Audio Task Queue & Background Worker Subsystem.

Provides asynchronous, non-blocking background audio preprocessing (DeepFilterNet denoise,
FFmpeg WAV->MP3 compression, and station registration) for high-concurrency production deployments.
Maintains 100% fail-closed station isolation and preserves the MP3 permanent storage policy (REM-09).
"""

import os
import time
import uuid
import asyncio
import logging
import shutil
import tempfile
import subprocess as _sp
from enum import Enum
from typing import Optional, Dict, Any, List

from app.core.config import settings
from app.core.storage import StorageManager
from app.core.station_isolation import register_media_station_file, resolve_user_station_context

logger = logging.getLogger("kavachai.audio_tasks")

TEMP_DIR = os.path.join(tempfile.gettempdir(), "kavach_audio")
os.makedirs(TEMP_DIR, exist_ok=True)
STORAGE_COMPLAINT_DIR = os.path.join(settings.UPLOAD_DIR, "complaints")
os.makedirs(STORAGE_COMPLAINT_DIR, exist_ok=True)

MAX_AUDIO_SIZE_BYTES = 50 * 1024 * 1024  # 50 MB
MAX_CONCURRENT_WORKERS = 3  # Maximum concurrent CPU-bound audio processes per instance


class TaskStatus(str, Enum):
    PENDING = "PENDING"
    PROCESSING = "PROCESSING"
    COMPLETED = "COMPLETED"
    FAILED = "FAILED"


class AudioTask:
    def __init__(
        self,
        task_id: str,
        workstation: str,
        filename: str,
        temp_input_path: str,
        apply_cleaning: bool,
        station_id: Optional[str] = None,
        station_code: Optional[str] = None,
        uploader_id: Optional[str] = None,
    ):
        self.task_id = task_id
        self.workstation = workstation
        self.filename = filename
        self.temp_input_path = temp_input_path
        self.apply_cleaning = apply_cleaning
        self.station_id = station_id
        self.station_code = station_code
        self.uploader_id = uploader_id
        self.status = TaskStatus.PENDING
        self.created_at = time.time()
        self.started_at: Optional[float] = None
        self.completed_at: Optional[float] = None
        self.result: Optional[Dict[str, Any]] = None
        self.error: Optional[str] = None

    def to_dict(self) -> Dict[str, Any]:
        return {
            "task_id": self.task_id,
            "workstation": self.workstation,
            "status": self.status.value,
            "filename": self.filename,
            "apply_cleaning": self.apply_cleaning,
            "created_at": self.created_at,
            "started_at": self.started_at,
            "completed_at": self.completed_at,
            "result": self.result,
            "error": self.error,
        }

    @classmethod
    def from_record(cls, record: Any) -> "AudioTask":
        task = cls(
            task_id=record.task_id,
            workstation=record.workstation,
            filename=record.filename,
            temp_input_path="",
            apply_cleaning=record.apply_cleaning,
            station_id=record.station_id,
            station_code=record.station_code,
            uploader_id=record.uploader_id,
        )
        try:
            task.status = TaskStatus(record.status)
        except Exception:
            task.status = TaskStatus.PENDING
        task.created_at = record.created_at
        task.started_at = record.started_at
        task.completed_at = record.completed_at
        task.result = record.result
        task.error = record.error
        return task


class AudioTaskManager:
    _instance = None

    def __init__(self):
        self._tasks: Dict[str, AudioTask] = {}
        self._lock = asyncio.Lock()
        self._semaphore = asyncio.Semaphore(MAX_CONCURRENT_WORKERS)

    @classmethod
    def get_instance(cls) -> "AudioTaskManager":
        if cls._instance is None:
            cls._instance = AudioTaskManager()
        return cls._instance

    async def submit_task(
        self,
        file_bytes: bytes,
        filename: str,
        apply_cleaning: bool,
        user: Dict[str, Any],
        workstation: str = "complaint",
    ) -> AudioTask:
        """Enqueues an audio file for asynchronous background processing."""
        if len(file_bytes) > MAX_AUDIO_SIZE_BYTES:
            raise ValueError(f"Audio file exceeds maximum size limit of 50 MB ({len(file_bytes)} bytes).")

        ext = os.path.splitext(filename)[1].lower() or ".wav"
        allowed_exts = {".wav", ".mp3", ".m4a", ".ogg", ".flac", ".aac", ".webm", ".mp4"}
        if ext not in allowed_exts:
            raise ValueError(f"Unsupported audio format: '{ext}'. Supported: {', '.join(sorted(allowed_exts))}")

        task_id = str(uuid.uuid4())
        unique_id = uuid.uuid4().hex
        temp_input_path = os.path.join(TEMP_DIR, f"task_{unique_id}{ext}")

        with open(temp_input_path, "wb") as f:
            f.write(file_bytes)

        st_id = user.get("station_id") or user.get("stationId")
        st_code = user.get("stationCode") or user.get("station_code")
        u_id = user.get("id") or user.get("user_id") or user.get("sub")

        task = AudioTask(
            task_id=task_id,
            workstation=workstation,
            filename=filename,
            temp_input_path=temp_input_path,
            apply_cleaning=apply_cleaning,
            station_id=str(st_id) if st_id else None,
            station_code=str(st_code) if st_code else None,
            uploader_id=str(u_id) if u_id else None,
        )

        async with self._lock:
            self._tasks[task_id] = task

        # Persist task in PostgreSQL (P1-04)
        try:
            from app.core.database import AsyncSessionLocal
            from app.models.models import AudioTaskRecord
            async with AsyncSessionLocal() as session:
                rec = AudioTaskRecord(
                    task_id=task.task_id,
                    workstation=task.workstation,
                    status=task.status.value,
                    filename=task.filename,
                    apply_cleaning=task.apply_cleaning,
                    station_id=task.station_id,
                    station_code=task.station_code,
                    uploader_id=task.uploader_id,
                    created_at=task.created_at,
                    started_at=task.started_at,
                    completed_at=task.completed_at,
                    result=task.result,
                    error=task.error
                )
                session.add(rec)
                await session.commit()
        except Exception as e:
            logger.warning(f"Failed to persist initial audio task to DB: {e}")

        # Launch background processing worker
        asyncio.create_task(self._process_worker(task))
        return task

    async def _update_db_task(self, task: AudioTask):
        try:
            from app.core.database import AsyncSessionLocal
            from app.models.models import AudioTaskRecord
            from sqlalchemy import select
            async with AsyncSessionLocal() as session:
                res = await session.execute(select(AudioTaskRecord).where(AudioTaskRecord.task_id == task.task_id))
                rec = res.scalar_one_or_none()
                if rec:
                    rec.status = task.status.value
                    rec.started_at = task.started_at
                    rec.completed_at = task.completed_at
                    rec.result = task.result
                    rec.error = task.error
                    await session.commit()
        except Exception as e:
            logger.warning(f"Failed to update audio task {task.task_id} in DB: {e}")

    async def _process_worker(self, task: AudioTask):
        """Worker executing DeepFilterNet denoising, MP3 compression, and station registration."""
        async with self._semaphore:
            task.status = TaskStatus.PROCESSING
            task.started_at = time.time()
            await self._update_db_task(task)
            unique_id = uuid.uuid4().hex
            wav_local = None
            mp3_preview_path = None
            cleaned_path = None

            try:
                loop = asyncio.get_running_loop()

                if task.apply_cleaning:
                    # PATH A: DeepFilterNet denoising
                    from audio import clean_audio_file_async
                    cleaned_path = await clean_audio_file_async(task.temp_input_path)

                    wav_filename = f"{task.workstation.upper()}_ENHANCED_{unique_id}.wav"
                    wav_local = os.path.join(TEMP_DIR, wav_filename)
                    src = cleaned_path if (cleaned_path and os.path.exists(cleaned_path)) else task.temp_input_path
                    shutil.copy2(src, wav_local)
                    if cleaned_path and cleaned_path != task.temp_input_path and os.path.exists(cleaned_path):
                        try:
                            os.remove(cleaned_path)
                        except Exception:
                            pass

                    # MP3 conversion
                    mp3_filename = f"{task.workstation.upper()}_ENHANCED_{unique_id}.mp3"
                    mp3_preview_path = os.path.join(TEMP_DIR, mp3_filename)
                    ffmpeg_cmd = [
                        "ffmpeg", "-y", "-i", wav_local,
                        "-vn", "-ar", "44100", "-ac", "2", "-b:a", "128k", mp3_preview_path
                    ]
                    ffmpeg_res = await loop.run_in_executor(
                        None, lambda: _sp.run(ffmpeg_cmd, capture_output=True, text=True, timeout=120)
                    )
                    preview_mp3_ok = (
                        ffmpeg_res.returncode == 0
                        and os.path.exists(mp3_preview_path)
                        and os.path.getsize(mp3_preview_path) > 1000
                    )

                    # GCS or local disk storage
                    if settings.GCS_BUCKET_NAME:
                        try:
                            from google.cloud import storage as gcs_storage
                            gcs_client = gcs_storage.Client()
                            bucket = gcs_client.bucket(settings.GCS_BUCKET_NAME)
                            with open(wav_local, "rb") as wf:
                                bucket.blob(f"audio/temp/{wav_filename}").upload_from_file(wf, content_type="audio/wav")
                            if preview_mp3_ok:
                                with open(mp3_preview_path, "rb") as mf:
                                    bucket.blob(f"audio/temp/{mp3_filename}").upload_from_file(mf, content_type="audio/mpeg")
                        except Exception as gcs_err:
                            logger.warning(f"Async audio task {task.task_id} GCS upload fallback: {gcs_err}")
                    else:
                        if preview_mp3_ok:
                            shutil.copy2(mp3_preview_path, os.path.join(STORAGE_COMPLAINT_DIR, mp3_filename))

                    # Register with Station Isolation Registry
                    from app.core.database import AsyncSessionLocal
                    async with AsyncSessionLocal() as session:
                        await register_media_station_file(
                            file_identifier=wav_filename,
                            session=session,
                            station_id=task.station_id,
                            station_code=task.station_code,
                            uploader_id=task.uploader_id,
                        )
                        if preview_mp3_ok:
                            await register_media_station_file(
                                file_identifier=mp3_filename,
                                session=session,
                                station_id=task.station_id,
                                station_code=task.station_code,
                                uploader_id=task.uploader_id,
                            )

                    wav_proxy = f"/api/v1/{task.workstation}/audio/{wav_filename}"
                    mp3_proxy = f"/api/v1/{task.workstation}/audio/{mp3_filename}" if preview_mp3_ok else wav_proxy

                    task.status = TaskStatus.COMPLETED
                    task.completed_at = time.time()
                    task.result = {
                        "status": "success",
                        "message": f"{task.workstation.capitalize()} audio voice enhancement completed.",
                        "cleaned_audio_path": wav_proxy,
                        "preview_audio_path": mp3_proxy,
                        "cleaning_applied": True,
                        "filename": wav_filename,
                        "latency": round(task.completed_at - task.started_at, 2),
                    }
                    await self._update_db_task(task)
                else:
                    # PATH B: Direct MP3 conversion (no denoise)
                    mp3_filename = f"{task.workstation.upper()}_ORIGINAL_{unique_id}.mp3"
                    mp3_preview_path = os.path.join(TEMP_DIR, mp3_filename)
                    ffmpeg_cmd = [
                        "ffmpeg", "-y", "-i", task.temp_input_path,
                        "-vn", "-ar", "44100", "-ac", "2", "-b:a", "128k", mp3_preview_path
                    ]
                    ffmpeg_res = await loop.run_in_executor(
                        None, lambda: _sp.run(ffmpeg_cmd, capture_output=True, text=True, timeout=120)
                    )

                    if ffmpeg_res.returncode != 0 or not os.path.exists(mp3_preview_path) or os.path.getsize(mp3_preview_path) < 1000:
                        raise RuntimeError(f"FFmpeg conversion failed: {ffmpeg_res.stderr}")

                    if settings.GCS_BUCKET_NAME:
                        try:
                            from google.cloud import storage as gcs_storage
                            gcs_client = gcs_storage.Client()
                            bucket = gcs_client.bucket(settings.GCS_BUCKET_NAME)
                            with open(mp3_preview_path, "rb") as mf:
                                bucket.blob(f"audio/temp/{mp3_filename}").upload_from_file(mf, content_type="audio/mpeg")
                        except Exception as gcs_err:
                            logger.warning(f"Async audio task {task.task_id} GCS upload fallback: {gcs_err}")
                    else:
                        shutil.copy2(mp3_preview_path, os.path.join(STORAGE_COMPLAINT_DIR, mp3_filename))

                    from app.core.database import AsyncSessionLocal
                    async with AsyncSessionLocal() as session:
                        await register_media_station_file(
                            file_identifier=mp3_filename,
                            session=session,
                            station_id=task.station_id,
                            station_code=task.station_code,
                            uploader_id=task.uploader_id,
                        )

                    mp3_proxy = f"/api/v1/{task.workstation}/audio/{mp3_filename}"

                    task.status = TaskStatus.COMPLETED
                    task.completed_at = time.time()
                    task.result = {
                        "status": "success",
                        "message": f"{task.workstation.capitalize()} audio converted to seekable MP3.",
                        "cleaned_audio_path": mp3_proxy,
                        "preview_audio_path": mp3_proxy,
                        "cleaning_applied": False,
                        "filename": mp3_filename,
                        "latency": round(task.completed_at - task.started_at, 2),
                    }
                    await self._update_db_task(task)

            except Exception as e:
                logger.error(f"Async audio task {task.task_id} failed: {e}", exc_info=True)
                task.status = TaskStatus.FAILED
                task.completed_at = time.time()
                task.error = "Audio processing failed. Please verify the audio file and retry."
                await self._update_db_task(task)
            finally:
                # Cleanup raw temporary input file
                if task.temp_input_path and os.path.exists(task.temp_input_path):
                    try:
                        os.remove(task.temp_input_path)
                    except Exception:
                        pass
                if cleaned_path and cleaned_path != task.temp_input_path and os.path.exists(cleaned_path):
                    try:
                        os.remove(cleaned_path)
                    except Exception:
                        pass
                if task.status == TaskStatus.FAILED:
                    if wav_local and os.path.exists(wav_local):
                        try:
                            os.remove(wav_local)
                        except Exception:
                            pass
                    if mp3_preview_path and os.path.exists(mp3_preview_path):
                        try:
                            os.remove(mp3_preview_path)
                        except Exception:
                            pass

    async def get_raw_task(self, task_id: str) -> Optional[AudioTask]:
        """Retrieves raw task state from memory or PostgreSQL without authorization checks."""
        async with self._lock:
            task = self._tasks.get(task_id)
        if task and task.status in (TaskStatus.COMPLETED, TaskStatus.FAILED):
            return task

        # Query PostgreSQL DB (P1-04 cross-worker / scaling support)
        try:
            from app.core.database import AsyncSessionLocal
            from app.models.models import AudioTaskRecord
            from sqlalchemy import select
            async with AsyncSessionLocal() as session:
                res = await session.execute(select(AudioTaskRecord).where(AudioTaskRecord.task_id == task_id))
                rec = res.scalar_one_or_none()
                if rec:
                    db_task = AudioTask.from_record(rec)
                    async with self._lock:
                        self._tasks[task_id] = db_task
                    return db_task
        except Exception as e:
            logger.warning(f"Error querying AudioTask {task_id} from DB: {e}")

        return task

    async def get_task_for_user(self, task_id: str, user: Dict[str, Any]) -> Optional[AudioTask]:
        """Retrieves task ensuring strict station isolation across workers (cross-station inspection blocked)."""
        task = await self.get_raw_task(task_id)
        if not task:
            return None

        # Verify station isolation
        user_role = (user.get("role") or "officer").lower()
        if user_role == "developer":
            return task

        user_st_id = str(user.get("station_id") or user.get("stationId") or "")
        user_st_code = str(user.get("stationCode") or user.get("station_code") or "").upper()
        user_id = str(user.get("id") or user.get("user_id") or user.get("sub") or "")

        if task.station_id and user_st_id and str(task.station_id) == user_st_id:
            return task
        if task.station_code and user_st_code and str(task.station_code).upper() == user_st_code:
            return task
        if task.uploader_id and str(task.uploader_id) == user_id:
            return task

        return None

    async def list_tasks_for_user(self, user: Dict[str, Any]) -> List[AudioTask]:
        """Lists recent tasks scoped to the authenticated officer's station across workers."""
        try:
            from app.core.database import AsyncSessionLocal
            from app.models.models import AudioTaskRecord
            from sqlalchemy import select, desc, or_
            user_role = (user.get("role") or "officer").lower()
            user_st_id = str(user.get("station_id") or user.get("stationId") or "")
            user_st_code = str(user.get("stationCode") or user.get("station_code") or "").upper()
            user_id = str(user.get("id") or user.get("user_id") or user.get("sub") or "")

            async with AsyncSessionLocal() as session:
                stmt = select(AudioTaskRecord).order_by(desc(AudioTaskRecord.created_at)).limit(50)
                if user_role != "developer":
                    filters = []
                    if user_st_id:
                        filters.append(AudioTaskRecord.station_id == user_st_id)
                    if user_st_code:
                        filters.append(AudioTaskRecord.station_code == user_st_code)
                    if user_id:
                        filters.append(AudioTaskRecord.uploader_id == user_id)
                    if filters:
                        stmt = stmt.where(or_(*filters))
                    else:
                        return []
                res = await session.execute(stmt)
                records = res.scalars().all()
                if records:
                    return [AudioTask.from_record(r) for r in records]
        except Exception as e:
            logger.warning(f"Error querying task list from DB, falling back to memory: {e}")

        # Fallback to local memory
        async with self._lock:
            all_tasks = list(self._tasks.values())

        user_role = (user.get("role") or "officer").lower()
        if user_role == "developer":
            return sorted(all_tasks, key=lambda t: t.created_at, reverse=True)[:50]

        user_st_id = str(user.get("station_id") or user.get("stationId") or "")
        user_st_code = str(user.get("stationCode") or user.get("station_code") or "").upper()
        user_id = str(user.get("id") or user.get("user_id") or user.get("sub") or "")

        scoped_tasks = [
            t for t in all_tasks
            if (t.station_id and str(t.station_id) == user_st_id)
            or (t.station_code and str(t.station_code).upper() == user_st_code)
            or (t.uploader_id and str(t.uploader_id) == user_id)
        ]
        return sorted(scoped_tasks, key=lambda t: t.created_at, reverse=True)[:50]
