import asyncio
import functools
import os
import io
import time
import shutil
import logging
import httpx
import subprocess as _sp
from app.core.database import AsyncSessionLocal
from fastapi import APIRouter, HTTPException, UploadFile, File, Form, Request
from pydantic import BaseModel
from typing import Optional
from fastapi.responses import StreamingResponse, FileResponse

from app.core.config import settings
from services.gemini_service import sanitize_model_name

logger = logging.getLogger("kavachai.complaint")
from app.core.storage import StorageManager
from app.core.timezone import format_ist, format_ist_date, now_ist, format_display, now_display, now_ist_naive
from services import (
    transcribe_audio,
    extract_complaint_fields,
    generate_complaint_letter,
    extract_chronological_fact_list,
    strip_transcript_metadata
)
from audio import (
    clean_audio_file,
    clean_audio_file_async,
    get_audio_duration_minutes
)
from app.api.v1.auth_cases import get_current_user_from_req, find_complaint_by_ref
from app.core.station_isolation import (
    resolve_user_station_context,
    build_station_query_filter,
    verify_record_station_access,
    register_media_station_file,
    verify_media_file_station_access
)

router = APIRouter(prefix="/api/v1/complaint", tags=["Complaint AI Model"])

class LetterRequestPayload(BaseModel):
    transcript: str
    model: str = "gemini-3.5-flash"
    station_name: Optional[str] = None
    district_name: Optional[str] = None
    letter_language: str = "kn"  # 'kn' = Kannada (default), 'en' = English, 'hi' = Hindi


class ExtractionPayload(BaseModel):
    transcript: Optional[str] = None   # no longer used for extraction — kept for backward compat
    complaint_letter: str               # PRIMARY: approved letter used for all field extraction
    model: str = "gemini-3.5-flash"
    fact_list: Optional[str] = None     # deprecated


class AmendLetterPayload(BaseModel):
    existing_letter: str
    supplementary_transcript: str
    letter_language: Optional[str] = "kn"
    model: Optional[str] = "gemini-3.5-flash"
    case_ref_no: Optional[str] = None

import tempfile
import uuid

TEMP_DIR = os.path.join(tempfile.gettempdir(), "kavach_audio")
os.makedirs(TEMP_DIR, exist_ok=True)

STORAGE_COMPLAINT_DIR = os.path.join(settings.UPLOAD_DIR, "complaint")
os.makedirs(STORAGE_COMPLAINT_DIR, exist_ok=True)

MAX_AUDIO_SIZE_BYTES = 50 * 1024 * 1024  # 50 MB

@router.post("/preprocess_audio")
async def preprocess_audio_endpoint(
    request: Request,
    file: Optional[UploadFile] = File(None),
    apply_cleaning: bool = Form(True),  # PATH A=True (DeepFilterNet), PATH B=False (convert only)
    async_mode: bool = Form(False)      # REM-23: Async task queue support (False=synchronous fallback)
):
    """
    PATH A (apply_cleaning=True):  DeepFilterNet denoise → WAV (GCS temp, for transcription)
                                   + FFmpeg WAV→MP3 (GCS temp, for preview + DB)
    PATH B (apply_cleaning=False): Any format → MP3 directly (GCS temp, for preview + DB)
    REM-23 (async_mode=True):      Queues task in background AudioTaskManager, returns 202 immediately.
    """
    user = get_current_user_from_req(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required to process complaint audio.")

    if not file:
        raise HTTPException(status_code=400, detail="Missing required audio file.")

    temp_path = None
    cleaned_path = None
    mp3_preview_path = None
    # Subprocess and shutil available via module-level imports
    try:
        start_time = time.time()
        file_ext = os.path.splitext(file.filename)[1].lower() or ".wav"

        # 1. Enforce 50 MB cap
        content = await file.read()
        if len(content) > MAX_AUDIO_SIZE_BYTES:
            raise HTTPException(status_code=400, detail="Audio upload exceeds maximum allowed file size of 50 MB.")

        # REM-23: If async_mode requested, enqueue to background worker queue and return immediately
        if async_mode:
            from app.core.audio_task_queue import AudioTaskManager
            manager = AudioTaskManager.get_instance()
            task = await manager.submit_task(
                file_bytes=content,
                filename=file.filename or f"complaint_{uuid.uuid4().hex}{file_ext}",
                apply_cleaning=apply_cleaning,
                user=user,
                workstation="complaint"
            )
            return {
                "status": "accepted",
                "task_id": task.task_id,
                "task_status": task.status.value,
                "status_url": f"/api/v1/audio/tasks/{task.task_id}",
                "message": "Audio preprocessing task queued successfully for background execution."
            }

        # 2. Save temp input file (Synchronous execution)
        unique_id = uuid.uuid4().hex
        temp_path = os.path.join(TEMP_DIR, f"temp_{unique_id}{file_ext}")
        with open(temp_path, "wb") as f:
            f.write(content)

        duration_minutes = get_audio_duration_minutes(temp_path)
        logger.info("Preprocessing audio",
                    extra={"apply_cleaning": apply_cleaning, "duration_mins": round(duration_minutes, 2)})

        os.makedirs(settings.AUDIO_UPLOAD_DIR, exist_ok=True)
        loop = asyncio.get_running_loop()

        # ── PATH A: DeepFilterNet → WAV + preview MP3 ─────────────────────────
        if apply_cleaning:
            cleaned_path = await clean_audio_file_async(temp_path)
            latency = time.time() - start_time
            logger.info("Voice denoising completed", extra={"latency_sec": round(latency, 2)})

            wav_filename = f"COMPLAINT_ENHANCED_{unique_id}.wav"
            wav_local = os.path.join(TEMP_DIR, wav_filename)
            src = cleaned_path if (cleaned_path and os.path.exists(cleaned_path)) else temp_path
            shutil.copy2(src, wav_local)
            if cleaned_path and cleaned_path != temp_path and os.path.exists(cleaned_path):
                try:
                    os.remove(cleaned_path)
                except Exception:
                    pass

            # Compress WAV → MP3 for fast preview (kept in GCS temp or local STORAGE_COMPLAINT_DIR)
            mp3_filename = f"COMPLAINT_ENHANCED_{unique_id}.mp3"
            mp3_preview_path = os.path.join(TEMP_DIR, mp3_filename)
            ffmpeg_cmd = ["ffmpeg", "-y", "-i", wav_local,
                          "-vn", "-ar", "44100", "-ac", "2", "-b:a", "128k", mp3_preview_path]
            ffmpeg_res = _sp.run(ffmpeg_cmd, capture_output=True, text=True, timeout=120)
            preview_mp3_ok = ffmpeg_res.returncode == 0 and \
                             os.path.exists(mp3_preview_path) and \
                             os.path.getsize(mp3_preview_path) > 1000

            if settings.GCS_BUCKET_NAME:
                try:
                    from google.cloud import storage as gcs_storage
                    gcs_client = gcs_storage.Client()
                    bucket = gcs_client.bucket(settings.GCS_BUCKET_NAME)
                    # Upload WAV to temp (for transcription)
                    with open(wav_local, "rb") as wf:
                        bucket.blob(f"audio/temp/{wav_filename}").upload_from_file(wf, content_type="audio/wav")
                    logger.info("WAV uploaded to GCS temp", extra={"blob": wav_filename})
                    # Upload preview MP3 to temp (for fast player preview)
                    if preview_mp3_ok:
                        with open(mp3_preview_path, "rb") as mf:
                            bucket.blob(f"audio/temp/{mp3_filename}").upload_from_file(mf, content_type="audio/mpeg")
                        logger.info("Preview MP3 uploaded to GCS temp", extra={"blob": mp3_filename})
                except Exception as gcs_err:
                    logger.warning("GCS upload failed (will serve from local)", extra={"error": str(gcs_err)})
            else:
                # Local dev: copy preview MP3 to STORAGE_COMPLAINT_DIR for immediate accessibility
                if preview_mp3_ok:
                    shutil.copy2(mp3_preview_path, os.path.join(STORAGE_COMPLAINT_DIR, mp3_filename))

            from app.core.database import AsyncSessionLocal
            from app.core.station_isolation import register_media_station_file
            if user:
                st_id = user.get("station_id") or user.get("stationId")
                st_code = user.get("stationCode") or user.get("station_code")
                u_id = user.get("id") or user.get("user_id") or user.get("sub")
                async with AsyncSessionLocal() as session:
                    await register_media_station_file(
                        file_identifier=wav_filename,
                        session=session,
                        station_id=st_id,
                        station_code=st_code,
                        uploader_id=u_id
                    )
                    if preview_mp3_ok:
                        await register_media_station_file(
                            file_identifier=mp3_filename,
                            session=session,
                            station_id=st_id,
                            station_code=st_code,
                            uploader_id=u_id
                        )

            wav_proxy = f"/api/v1/complaint/audio/{wav_filename}"
            mp3_proxy = f"/api/v1/complaint/audio/{mp3_filename}" if preview_mp3_ok else wav_proxy
            return {
                "status": "success",
                "message": "Complaint audio voice enhancement completed.",
                "cleaned_audio_path": wav_proxy,    # WAV — send to transcription
                "preview_audio_path": mp3_proxy,   # MP3 — use for player preview
                "cleaning_applied": True,
                "filename": wav_filename,
                "latency": round(latency, 2)
            }

        # ── PATH B: Any format → MP3 (no DeepFilterNet) ───────────────────────
        else:
            mp3_filename = f"COMPLAINT_ORIGINAL_{unique_id}.mp3"
            mp3_preview_path = os.path.join(TEMP_DIR, mp3_filename)
            ffmpeg_cmd = ["ffmpeg", "-y", "-i", temp_path,
                          "-vn", "-ar", "44100", "-ac", "2", "-b:a", "128k", mp3_preview_path]
            ffmpeg_res = _sp.run(ffmpeg_cmd, capture_output=True, text=True, timeout=120)
            latency = time.time() - start_time

            if ffmpeg_res.returncode != 0 or not os.path.exists(mp3_preview_path) or \
               os.path.getsize(mp3_preview_path) < 1000:
                raise HTTPException(status_code=500, detail="Audio format conversion failed.")

            if settings.GCS_BUCKET_NAME:
                try:
                    from google.cloud import storage as gcs_storage
                    gcs_client = gcs_storage.Client()
                    bucket = gcs_client.bucket(settings.GCS_BUCKET_NAME)
                    with open(mp3_preview_path, "rb") as mf:
                        bucket.blob(f"audio/temp/{mp3_filename}").upload_from_file(mf, content_type="audio/mpeg")
                    logger.info("Original MP3 uploaded to GCS temp", extra={"blob": mp3_filename})
                except Exception as gcs_err:
                    logger.warning("GCS upload of original MP3 failed", extra={"error": str(gcs_err)})
            else:
                shutil.copy2(mp3_preview_path, os.path.join(STORAGE_COMPLAINT_DIR, mp3_filename))

            from app.core.database import AsyncSessionLocal
            from app.core.station_isolation import register_media_station_file
            if user:
                st_id = user.get("station_id") or user.get("stationId")
                st_code = user.get("stationCode") or user.get("station_code")
                u_id = user.get("id") or user.get("user_id") or user.get("sub")
                async with AsyncSessionLocal() as session:
                    await register_media_station_file(
                        file_identifier=mp3_filename,
                        session=session,
                        station_id=st_id,
                        station_code=st_code,
                        uploader_id=u_id
                    )

            mp3_proxy = f"/api/v1/complaint/audio/{mp3_filename}"
            return {
                "status": "success",
                "message": "Complaint audio converted to seekable MP3.",
                "cleaned_audio_path": mp3_proxy,   # MP3 — send to transcription
                "preview_audio_path": mp3_proxy,   # MP3 — same for player preview
                "cleaning_applied": False,
                "filename": mp3_filename,
                "latency": round(latency, 2)
            }

    except HTTPException:
        raise
    except Exception as e:
        logger.error("Audio preprocessing failed", exc_info=True)
        raise HTTPException(status_code=500, detail="Audio preprocessing failed on server.")
    finally:
        for p in [temp_path, mp3_preview_path, cleaned_path]:
            if p and os.path.exists(p):
                try:
                    os.remove(p)
                except Exception:
                    pass


@router.get("/audio/{filename}")
async def serve_cleaned_audio(filename: str, request: Request):
    """
    Streams a DeepFilterNet-cleaned audio file with JWT authentication.
    Checks GCS audio/temp/ (uncompressed WAV for preview) and
    audio/permanent/ (compressed MP3 for post-transcription/registry).
    Production: GCS-backed (works across all Cloud Run instances).
    Development: local AUDIO_UPLOAD_DIR fallback.
    """
    from app.api.v1.auth_cases import get_current_user_from_req
    user = get_current_user_from_req(request)
    if not user:
        raise HTTPException(
            status_code=401,
            detail="Authentication required to stream complaint audio. Provide Bearer token or ?token= parameter."
        )
    safe_filename = os.path.basename(filename)
    allowed_exts = {".wav", ".mp3", ".m4a", ".ogg", ".aac", ".webm", ".flac", ".mp4"}
    ext = os.path.splitext(safe_filename)[1].lower()
    if not ext or ext not in allowed_exts:
        raise HTTPException(status_code=400, detail="Invalid audio file extension")

    media_type = "audio/wav" if ext == ".wav" else ("audio/ogg" if ext == ".ogg" else ("audio/webm" if ext == ".webm" else "audio/mpeg"))

    base_no_ext, current_ext = os.path.splitext(safe_filename)
    current_ext = current_ext.lower()
    alt_ext = ".mp3" if current_ext == ".wav" else (".wav" if current_ext == ".mp3" else current_ext)
    alt_filename = f"{base_no_ext}{alt_ext}"
    sha_prefix = base_no_ext[:2] if len(base_no_ext) >= 2 else ""

    from app.core.database import AsyncSessionLocal
    from app.core.station_isolation import verify_media_file_station_access
    async with AsyncSessionLocal() as session:
        has_access = await verify_media_file_station_access(user, safe_filename, session)
        if not has_access:
            raise HTTPException(
                status_code=403,
                detail="Permission Denied: Cross-station complaint audio access is strictly forbidden."
            )

    # ── Production: Stream from GCS ──────────────────────────────────────────
    if settings.GCS_BUCKET_NAME:
        try:
            from google.cloud import storage as gcs_storage
            try:
                from google.api_core.exceptions import NotFound as GCSNotFound
            except ImportError:
                GCSNotFound = Exception
            gcs_client = gcs_storage.Client()
            bucket = gcs_client.bucket(settings.GCS_BUCKET_NAME)
            
            gcs_paths = [
                f"audio/permanent/{safe_filename}",
                f"audio/permanent/{alt_filename}",
                f"audio/temp/{safe_filename}",
                f"audio/temp/{alt_filename}",
                f"media/audio/sha256/{sha_prefix}/{safe_filename}",
                f"media/audio/sha256/{sha_prefix}/{alt_filename}",
                f"media/audio/{safe_filename}",
                f"media/audio/{alt_filename}",
            ]
            for gcs_path in gcs_paths:
                blob = bucket.blob(gcs_path)
                try:
                    audio_bytes = blob.download_as_bytes()
                    target_filename = os.path.basename(gcs_path)
                    resolved_ext = os.path.splitext(target_filename)[1].lower()
                    media_type = "audio/mpeg" if resolved_ext == ".mp3" else "audio/wav"
                    logger.info("Serving audio from GCS", extra={"path": gcs_path, "size_bytes": len(audio_bytes)})
                    return StreamingResponse(
                        io.BytesIO(audio_bytes),
                        media_type=media_type,
                        headers={
                            "Content-Disposition": f'inline; filename="{target_filename}"',
                            "Content-Length": str(len(audio_bytes)),
                            "Accept-Ranges": "bytes",
                            "Cache-Control": "public, max-age=3600"
                        }
                    )
                except GCSNotFound:
                    continue
            logger.warning("Audio not found in any GCS path", extra={"filename": safe_filename})
            raise HTTPException(status_code=404, detail=f"Audio file not found in cloud storage: {safe_filename}")
        except HTTPException:
            raise
        except Exception as e:
            logger.error("GCS stream failed", extra={"error": str(e)})
            raise HTTPException(status_code=503, detail="Cloud audio storage temporarily unavailable.")

    # ── Dev / Fallback: Serve from local disk with FileResponse (Range Requests for seeking) ──
    candidate_paths = [
        os.path.join(STORAGE_COMPLAINT_DIR, safe_filename),
        os.path.join(STORAGE_COMPLAINT_DIR, alt_filename),
        os.path.join(settings.AUDIO_UPLOAD_DIR, safe_filename),
        os.path.join(settings.AUDIO_UPLOAD_DIR, alt_filename),
        os.path.join(TEMP_DIR, safe_filename),
        os.path.join(TEMP_DIR, alt_filename),
        StorageManager.resolve_file_path(safe_filename),
        StorageManager.resolve_file_path(alt_filename),
        StorageManager.resolve_file_path(filename)
    ]
    local_path = None
    for cp in candidate_paths:
        if cp and os.path.exists(cp) and os.path.getsize(cp) > 100:
            local_path = cp
            break

    if local_path and os.path.exists(local_path):
        return FileResponse(
            local_path,
            media_type=media_type,
            headers={
                "Content-Disposition": f'inline; filename="{os.path.basename(local_path)}"',
                "Accept-Ranges": "bytes",
                "Cache-Control": "public, max-age=3600"
            }
        )

    raise HTTPException(status_code=404, detail=f"Audio file not found: {safe_filename}")


def print_job_start(job_name: str, details: dict):
    logger.info(f"Job started: {job_name}", extra=details)

def print_job_complete(job_name: str, duration_sec: float, summary_items: dict = None):
    extra = {"duration_sec": round(duration_sec, 2)}
    if summary_items:
        extra.update(summary_items)
    logger.info(f"Job completed: {job_name}", extra=extra)

@router.post("/transcribe")
async def transcribe_audio_endpoint(
    request: Request,
    audio_file: Optional[UploadFile] = File(None),
    file: Optional[UploadFile] = File(None),
    cleaned_audio_path: Optional[str] = Form(None),
    model_name: str = Form("gemini-3.5-flash"),
    transcription_language: str = Form("kn")  # 'kn' = Kannada (default), 'en' = English, 'hi' = Hindi
):
    """Transcribes audio using Gemini Speech-to-Text Model with server-side disk fallback."""
    user = get_current_user_from_req(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required to transcribe complaint audio.")

    temp_path = None
    target_path = None
    should_cleanup = False
    mp3_temp_path = None   # extra temp file for MP3 compression

    try:
        start_time = time.time()
        unique_id = uuid.uuid4().hex

        # ── STEP 1: Resolve audio source ─────────────────────────────────────
        # Priority 1: Proxy URL from preprocess_audio (GCS-backed, cloud-safe)
        if cleaned_audio_path and cleaned_audio_path.startswith("/api/v1/complaint/audio/"):
            gcs_filename = os.path.basename(cleaned_audio_path)
            if settings.GCS_BUCKET_NAME:
                try:
                    from google.cloud import storage as gcs_storage
                    gcs_client = gcs_storage.Client()
                    bucket_obj = gcs_client.bucket(settings.GCS_BUCKET_NAME)
                    # Check audio/temp/ (WAV) first, then audio/permanent/ (MP3)
                    for gcs_prefix in ["audio/temp", "audio/permanent"]:
                        blob = bucket_obj.blob(f"{gcs_prefix}/{gcs_filename}")
                        if blob.exists():
                            logger.info("Downloading audio from GCS for transcription",
                                        extra={"path": f"{gcs_prefix}/{gcs_filename}"})
                            audio_bytes = blob.download_as_bytes()
                            ext = os.path.splitext(gcs_filename)[1] or ".wav"
                            temp_path = os.path.join(TEMP_DIR, f"transcribe_{unique_id}{ext}")
                            with open(temp_path, "wb") as f:
                                f.write(audio_bytes)
                            target_path = temp_path
                            should_cleanup = True
                            break
                except Exception as gcs_err:
                    logger.warning("GCS download failed for transcription",
                                   extra={"error": str(gcs_err)})
            # Local dev fallback for proxy URL
            if not target_path:
                candidate_paths = [
                    os.path.join(STORAGE_COMPLAINT_DIR, gcs_filename),
                    os.path.join(settings.AUDIO_UPLOAD_DIR, gcs_filename),
                    os.path.join(TEMP_DIR, gcs_filename)
                ]
                for cp in candidate_paths:
                    if cp and os.path.exists(cp) and os.path.getsize(cp) > 100:
                        target_path = cp
                        break

        # Priority 2: Legacy local disk path (dev mode)
        elif cleaned_audio_path:
            resolved_disk_path = StorageManager.resolve_file_path(cleaned_audio_path)
            if resolved_disk_path and os.path.exists(resolved_disk_path) and \
               os.path.getsize(resolved_disk_path) > 1000:
                target_path = resolved_disk_path

        # Priority 3: Directly uploaded audio file
        input_file = audio_file or file
        if not target_path and input_file:
            unique_id = uuid.uuid4().hex
            fname = input_file.filename or "recording.wav"
            ext = os.path.splitext(fname)[1].lower() or ".wav"
            temp_path = os.path.join(TEMP_DIR, f"complaint_direct_{unique_id}{ext}")
            content = await input_file.read()
            if len(content) > MAX_AUDIO_SIZE_BYTES:
                raise HTTPException(status_code=400,
                                    detail="Audio upload exceeds maximum allowed file size of 50 MB.")
            with open(temp_path, "wb") as f:
                f.write(content)

            if ext == ".wav":
                target_path = temp_path
                cleaned_audio_path = f"/api/v1/complaint/audio/{os.path.basename(temp_path)}"
            else:
                # Compulsorily convert non-WAV to 128k MP3 in TEMP_DIR
                mp3_name = f"COMPLAINT_DIRECT_{unique_id}.mp3"
                mp3_temp = os.path.join(TEMP_DIR, mp3_name)
                ffmpeg_cmd = ["ffmpeg", "-y", "-i", temp_path, "-vn", "-ar", "44100", "-ac", "2", "-b:a", "128k", mp3_temp]
                _sp.run(ffmpeg_cmd, capture_output=True, text=True, timeout=120)
                target_path = mp3_temp if os.path.exists(mp3_temp) else temp_path
                cleaned_audio_path = f"/api/v1/complaint/audio/{os.path.basename(target_path)}"
            should_cleanup = False

        if not target_path or not os.path.exists(target_path):
            raise HTTPException(status_code=400,
                                detail="No valid audio file or path provided for transcription.")

        from app.core.station_isolation import register_media_station_file
        if user and target_path:
            st_id = user.get("station_id") or user.get("stationId")
            st_code = user.get("stationCode") or user.get("station_code")
            u_id = user.get("id") or user.get("user_id") or user.get("userId")
            async with AsyncSessionLocal() as session:
                await register_media_station_file(
                    file_identifier=os.path.basename(target_path),
                    session=session,
                    station_id=st_id,
                    station_code=st_code,
                    uploader_id=u_id
                )

        file_size_mb = round(os.path.getsize(target_path) / (1024 * 1024), 2)
        print_job_start("Audio Transcription (Speech-to-Text ASR)", {
            "AI Model": model_name,
            "Target Path": target_path,
            "File Size": f"{file_size_mb} MB"
        })

        # ── STEP 2: Transcription — send FULL uncompressed WAV to Gemini ─────
        loop = asyncio.get_running_loop()
        try:
            transcript, latency = await asyncio.wait_for(
                loop.run_in_executor(
                    None,
                    functools.partial(transcribe_audio, settings.GEMINI_API_KEY, sanitize_model_name(model_name), target_path, transcription_language)
                ),
                timeout=300.0
            )
        except asyncio.TimeoutError:
            logger.error("Audio transcription timed out",
                         extra={"file": target_path, "timeout_sec": 300})
            raise HTTPException(status_code=504,
                                detail="Audio transcription timed out. Please try a shorter audio file.")

        # ── STEP 3: Post-transcription WAV→MP3 compression ───────────────────
        # Cloud: download WAV from GCS temp → compress → upload MP3 to GCS permanent → delete WAV
        # Local: compress local WAV → MP3 in place
        compressed_audio_path = None

        if cleaned_audio_path and cleaned_audio_path.startswith("/api/v1/complaint/audio/"):
            gcs_filename = os.path.basename(cleaned_audio_path)
            if gcs_filename.endswith(".wav") and target_path and os.path.exists(target_path):
                mp3_filename = os.path.splitext(gcs_filename)[0] + ".mp3"
                mp3_temp_path = os.path.join(TEMP_DIR, f"mp3_{unique_id}.mp3")
                ffmpeg_cmd = [
                    "ffmpeg", "-y", "-i", target_path,
                    "-vn", "-ar", "44100", "-ac", "2", "-b:a", "128k",
                    mp3_temp_path
                ]
                ffmpeg_res = _sp.run(ffmpeg_cmd, capture_output=True, text=True, timeout=120)
                if ffmpeg_res.returncode == 0 and os.path.exists(mp3_temp_path) and \
                   os.path.getsize(mp3_temp_path) > 1000:
                    # Upload MP3 to GCS permanent storage
                    if settings.GCS_BUCKET_NAME:
                        try:
                            from google.cloud import storage as gcs_storage
                            gcs_cl = gcs_storage.Client()
                            bkt = gcs_cl.bucket(settings.GCS_BUCKET_NAME)
                            with open(mp3_temp_path, "rb") as mf:
                                bkt.blob(f"audio/permanent/{mp3_filename}").upload_from_file(
                                    mf, content_type="audio/mpeg")
                            # Set MP3 path FIRST — before attempting WAV deletion
                            compressed_audio_path = f"/api/v1/complaint/audio/{mp3_filename}"
                            logger.info("MP3 saved to GCS permanent",
                                        extra={"mp3": mp3_filename})
                            # Delete original WAV and temp preview MP3 — non-critical, separate try block
                            try:
                                wav_blob = bkt.blob(f"audio/temp/{gcs_filename}")
                                if wav_blob.exists():
                                    wav_blob.delete()
                                    logger.info("WAV deleted from GCS temp",
                                                extra={"wav": gcs_filename})
                                preview_mp3_blob = bkt.blob(f"audio/temp/{mp3_filename}")
                                if preview_mp3_blob.exists():
                                    preview_mp3_blob.delete()
                                    logger.info("Preview MP3 deleted from GCS temp",
                                                extra={"mp3": mp3_filename})
                            except Exception as del_err:
                                logger.warning("Temp cleanup from GCS failed (non-critical)",
                                               extra={"error": str(del_err)})
                        except Exception as gcs_err:
                            logger.error("GCS MP3 upload failed", extra={"error": str(gcs_err)})
                            compressed_audio_path = cleaned_audio_path

                    else:
                        # Local dev: move MP3 to STORAGE_COMPLAINT_DIR, delete WAV, return MP3 proxy URL
                        import shutil as _shutil
                        mp3_dest = os.path.join(STORAGE_COMPLAINT_DIR, mp3_filename)
                        _shutil.copy2(mp3_temp_path, mp3_dest)
                        try:
                            os.remove(mp3_temp_path)
                        except Exception:
                            pass
                        mp3_temp_path = None  # already handled, skip finally cleanup
                        # Delete original WAV locally
                        for wav_dir in [TEMP_DIR, settings.AUDIO_UPLOAD_DIR, STORAGE_COMPLAINT_DIR]:
                            wav_cand = os.path.join(wav_dir, gcs_filename)
                            if os.path.exists(wav_cand) and wav_cand != mp3_dest:
                                try:
                                    os.remove(wav_cand)
                                except Exception:
                                    pass
                        compressed_audio_path = f"/api/v1/complaint/audio/{mp3_filename}"
                        logger.info("MP3 saved locally to STORAGE_COMPLAINT_DIR", extra={"mp3": mp3_filename})

                else:
                    logger.warning("FFmpeg MP3 compression failed",
                                   extra={"stderr": ffmpeg_res.stderr[:200]})
                    compressed_audio_path = cleaned_audio_path
            else:
                # PATH B: Already MP3 (in GCS temp) — promote to permanent
                mp3_filename = gcs_filename  # COMPLAINT_ORIGINAL_{uuid}.mp3
                if settings.GCS_BUCKET_NAME:
                    try:
                        from google.cloud import storage as gcs_storage
                        gcs_cl = gcs_storage.Client()
                        bkt = gcs_cl.bucket(settings.GCS_BUCKET_NAME)
                        # Copy from temp to permanent
                        src_blob = bkt.blob(f"audio/temp/{mp3_filename}")
                        dst_blob = bkt.blob(f"audio/permanent/{mp3_filename}")
                        bkt.copy_blob(src_blob, bkt, f"audio/permanent/{mp3_filename}")
                        compressed_audio_path = f"/api/v1/complaint/audio/{mp3_filename}"
                        logger.info("PATH B MP3 promoted to GCS permanent", extra={"mp3": mp3_filename})
                        # Delete from temp
                        try:
                            src_blob.delete()
                        except Exception:
                            pass
                    except Exception as gcs_err:
                        logger.warning("PATH B GCS promotion failed", extra={"error": str(gcs_err)})
                        compressed_audio_path = cleaned_audio_path
                else:
                    # Local dev: ensure MP3 is saved in STORAGE_COMPLAINT_DIR
                    local_src = os.path.join(TEMP_DIR, mp3_filename)
                    perm_dest = os.path.join(STORAGE_COMPLAINT_DIR, mp3_filename)
                    if os.path.exists(local_src) and not os.path.exists(perm_dest):
                        shutil.copy2(local_src, perm_dest)
                    compressed_audio_path = f"/api/v1/complaint/audio/{mp3_filename}"

        elif cleaned_audio_path:
            # Local/dev mode: use StorageManager (compresses + deletes WAV locally)
            compressed_audio_path = StorageManager.compress_wav_to_mp3(cleaned_audio_path)

        total_latency = time.time() - start_time
        print_job_complete("Audio Transcription (Speech-to-Text ASR)", total_latency, {
            "Transcript Length": f"{len(transcript)} characters",
            "Model Used": model_name,
            "Permanent Storage": compressed_audio_path or "N/A"
        })

        return {
            "status": "success",
            "transcript": transcript,
            "cleaned_audio_path": compressed_audio_path or cleaned_audio_path,
            "model_used": model_name,
            "latency_seconds": round(total_latency, 2)
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error("Transcription failed", exc_info=True)
        raise HTTPException(status_code=500,
                            detail="Transcription service encountered an internal error.")
    finally:
        # Clean up local temp WAV (downloaded from GCS)
        if should_cleanup and temp_path and os.path.exists(temp_path):
            try:
                os.remove(temp_path)
            except Exception:
                pass
        # Clean up local temp MP3 (uploaded to GCS)
        if mp3_temp_path and os.path.exists(mp3_temp_path):
            try:
                os.remove(mp3_temp_path)
            except Exception:
                pass

@router.post("/generate_letter")
async def generate_letter_endpoint(request: Request, payload: LetterRequestPayload):
    """Generates Chronological Fact List and Formal Petition Letter."""
    user = get_current_user_from_req(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required to generate complaint letter.")

    try:
        start_time = time.time()
        resolved_model = sanitize_model_name(payload.model)

        print_job_start("AI Complaint Letter Generation", {
            "AI Model": resolved_model,
            "Police Station": payload.station_name or "Not Specified",
            "District": payload.district_name or "Not Specified",
            "Transcript Length": f"{len(payload.transcript or '')} characters"
        })

        loop = asyncio.get_running_loop()
        complaint_letter, fact_list = await loop.run_in_executor(
            None,
            functools.partial(
                generate_complaint_letter,
                None,
                payload.transcript,
                None,  # extracted_fields
                payload.station_name or "",
                payload.district_name or "",
                resolved_model,
                resolved_model,  # force_model
                None,  # fact_list
                payload.letter_language or "kn",  # letter_language
            )
        )

        latency = time.time() - start_time
        print_job_complete("AI Complaint Letter Generation", latency, {
            "Letter Length": f"{len(complaint_letter or '')} characters",
            "Fact List Status": "Extracted Successfully" if fact_list else "None"
        })
        
        return {
            "status": "success",
            "complaint_letter": complaint_letter,
            "fact_list": fact_list,
            "latency_seconds": round(latency, 2)
        }
    except Exception as e:
        logger.error("Letter generation failed", exc_info=True)
        raise HTTPException(status_code=500, detail="Complaint letter generation temporarily unavailable. Please retry.")

@router.post("/extract_fields")
async def extract_fields_endpoint(request: Request, payload: ExtractionPayload):
    """Extracts structured metadata fields from the approved complaint letter (NOT from transcript)."""
    user = get_current_user_from_req(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required to extract complaint fields.")

    try:
        start_time = time.time()
        resolved_model = sanitize_model_name(payload.model)

        if not payload.complaint_letter or not payload.complaint_letter.strip():
            raise HTTPException(status_code=400,
                                detail="complaint_letter is required for field extraction.")

        print_job_start("Metadata Field Extraction (Letter-Based)", {
            "AI Model": resolved_model,
            "Letter Length": f"{len(payload.complaint_letter)} characters"
        })

        loop = asyncio.get_running_loop()
        # Extract directly from the approved complaint letter — no fact_list, no transcript
        extracted_fields = await loop.run_in_executor(
            None,
            functools.partial(extract_complaint_fields, None, payload.complaint_letter,
                              resolved_model, resolved_model)
        )
        latency = time.time() - start_time

        field_count = len(extracted_fields) if isinstance(extracted_fields, dict) else 0
        print_job_complete("Metadata Field Extraction (Letter-Based)", latency, {
            "Extracted Fields Count": f"{field_count} fields structured",
            "Source": "Approved Complaint Letter"
        })

        return {
            "status": "success",
            "extracted_fields": extracted_fields,
            "latency_seconds": round(latency, 2)
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error("Field extraction failed", exc_info=True)
        raise HTTPException(status_code=500, detail="Metadata extraction temporarily unavailable. Please retry.")


@router.post("/amend_letter")
async def amend_letter_endpoint(request: Request, payload: AmendLetterPayload):
    """Updates an existing formal Complaint Letter by merging a new supplementary transcript into it."""
    user = get_current_user_from_req(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required to amend complaint letter.")

    if payload.case_ref_no and user.get("role") != "developer":
        from app.core.database import AsyncSessionLocal
        from app.models.models import PoliceStation
        from sqlalchemy import select
        async with AsyncSessionLocal() as session:
            complaint = await find_complaint_by_ref(session, payload.case_ref_no)
            if complaint:
                user_st_code = user.get("stationCode")
                if not user_st_code or not complaint.police_station_id:
                    raise HTTPException(status_code=403, detail="Permission Denied: Station authorization failed.")
                st_res = await session.execute(select(PoliceStation).where(PoliceStation.station_id == complaint.police_station_id))
                st_obj = st_res.scalar_one_or_none()
                if not st_obj or st_obj.station_code.strip().lower() != user_st_code.strip().lower():
                    raise HTTPException(status_code=403, detail="Permission Denied: Cross-station complaint access is strictly forbidden.")

    try:
        start_time = time.time()
        resolved_model = sanitize_model_name(payload.model)
        lang = payload.letter_language or "kn"

        if not payload.existing_letter or not payload.existing_letter.strip():
            raise HTTPException(status_code=400, detail="existing_letter is required for letter amendment.")

        if not payload.supplementary_transcript or not payload.supplementary_transcript.strip():
            raise HTTPException(status_code=400, detail="supplementary_transcript is required for letter amendment.")

        from config.prompts import get_amend_letter_prompt
        prompt_text = get_amend_letter_prompt(payload.existing_letter, payload.supplementary_transcript, language=lang)

        print_job_start(f"Supplementary Letter Amendment ({lang.upper()})", {
            "AI Model": resolved_model,
            "Language": lang,
            "Existing Letter Length": f"{len(payload.existing_letter)} chars",
            "Supplementary Transcript": payload.supplementary_transcript[:100] + "..."
        })

        loop = asyncio.get_running_loop()
        from services.gemini_service import _create_vertex_client
        from google.genai import types

        def _amend_sync():
            cl = _create_vertex_client(location="asia-south1", model_name=resolved_model)
            cfg = types.GenerateContentConfig(
                system_instruction=prompt_text,
                temperature=0.0,
                max_output_tokens=8192,
                thinking_config=types.ThinkingConfig(thinking_budget=1024),
            )
            res = cl.models.generate_content(
                model=resolved_model,
                contents=["Update the formal complaint letter with the supplementary statement."],
                config=cfg
            )
            return res.text if res else ""

        amended_letter = await loop.run_in_executor(None, _amend_sync)
        if amended_letter:
            import re
            amended_letter = re.sub(r'\*\*', '', amended_letter).strip()
        latency = time.time() - start_time

        print_job_complete("Supplementary Letter Amendment", latency, {
            "Amended Letter Length": f"{len(amended_letter or '')} chars"
        })

        return {
            "status": "success",
            "amended_letter": amended_letter,
            "formal_complaint_letter": amended_letter,
            "latency_seconds": round(latency, 2)
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error("Amend letter failed", exc_info=True)
        raise HTTPException(status_code=500, detail="Complaint amendment temporarily unavailable. Please retry.")

async def ensure_pdf_service_running():
    """Auto-heal: ensure Node.js PDF microservice is active on configured port."""
    import socket
    import sys
    pdf_port = settings.PDF_SERVICE_PORT
    try:
        s = socket.socket()
        s.settimeout(0.5)
        s.connect(("127.0.0.1", pdf_port))
        s.close()
        return True
    except OSError:
        pass

    try:
        import subprocess
        pdf_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", "pdf-service"))
        if os.path.exists(pdf_dir):
            env_copy = os.environ.copy()
            env_copy["PORT"] = str(pdf_port)
            extra_kwargs = {}
            if sys.platform == "win32":
                extra_kwargs["creationflags"] = subprocess.CREATE_NEW_PROCESS_GROUP
            subprocess.Popen(
                ["node", "index.js"],
                cwd=pdf_dir,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                env=env_copy,
                **extra_kwargs,
            )
            # Wait for readiness with retry
            for _ in range(10):
                await asyncio.sleep(0.5)
                try:
                    s = socket.socket()
                    s.settimeout(0.3)
                    s.connect(("127.0.0.1", pdf_port))
                    s.close()
                    logger.info("PDF service auto-started successfully", extra={"port": pdf_port})
                    return True
                except OSError:
                    continue
            logger.warning("PDF service auto-start: readiness probe timed out", extra={"port": pdf_port})
            return True
    except Exception as e:
        logger.error("PDF service auto-start failed", exc_info=True)
    return False

@router.post("/pdf/letter")
async def generate_pdf_letter_endpoint(request: Request, payload: dict):
    """Generates PDF for complaint letter via PDF microservice."""
    user = get_current_user_from_req(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required to generate complaint letter.")

    case_ref_no = payload.get("complaintReferenceNumber") or payload.get("caseRefNo") or payload.get("case_reference_number")
    if case_ref_no and user.get("role") != "developer":
        from app.core.database import AsyncSessionLocal
        from app.models.models import Complaint, PoliceStation
        from sqlalchemy import select
        async with AsyncSessionLocal() as session:
            complaint = await find_complaint_by_ref(session, case_ref_no)
            if complaint:
                user_st_code = user.get("stationCode")
                if not user_st_code or not complaint.police_station_id:
                    raise HTTPException(status_code=403, detail="Permission Denied: Station authorization failed.")
                st_res = await session.execute(select(PoliceStation).where(PoliceStation.station_id == complaint.police_station_id))
                st_obj = st_res.scalar_one_or_none()
                if not st_obj or st_obj.station_code.strip().lower() != user_st_code.strip().lower():
                    raise HTTPException(status_code=403, detail="Permission Denied: Cross-station complaint access is strictly forbidden.")

    try:
        start_time = time.time()
        print_job_start("Official PDF Complaint Letter Generation", {
            "Document Type": "Complaint Petition Letter (A4 Portrait)",
            "Place": payload.get("place", "N/A"),
            "Date": payload.get("date", "N/A"),
            "Layout Engine": "Full Justified Alignment + Nudi Kannada Font"
        })

        await ensure_pdf_service_running()
        pdf_service_url = f"http://localhost:{settings.PDF_SERVICE_PORT}/generate-pdf"
        async with httpx.AsyncClient() as client:
            response = await client.post(pdf_service_url, json={
                "type": "letter",
                "data": payload
            }, headers={"X-Internal-Key": settings.PDF_INTERNAL_KEY}, timeout=30.0)
            
            if response.status_code != 200:
                raise HTTPException(status_code=response.status_code, detail="PDF service failed: " + response.text)
            
            latency = time.time() - start_time
            content_len_kb = round(len(response.content) / 1024, 2)
            print_job_complete("Official PDF Complaint Letter Generation", latency, {
                "PDF File Size": f"{content_len_kb} KB ({len(response.content)} bytes)",
                "Content-Type": "application/pdf"
            })

            return StreamingResponse(
                io.BytesIO(response.content),
                media_type="application/pdf",
                headers={"Content-Disposition": "inline; filename=complaint_letter.pdf"}
            )
    except Exception as e:
        logger.error("Letter PDF generation failed", exc_info=True)
        raise HTTPException(status_code=502, detail="Complaint letter PDF rendering service temporarily unavailable. Please retry.")

@router.post("/pdf/registration")
async def generate_pdf_registration_endpoint(request: Request, payload: dict):
    """
    Enriches payload from DB (station, officer, edit history) before sending to PDF service.
    NOTE: receiving_officer_id is NULL for all existing complaints — falls back to JWT user.
    """
    user = get_current_user_from_req(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required to generate official FIR registration document.")

    from app.core.database import AsyncSessionLocal
    from app.models.models import Complaint, PoliceStation, User
    from sqlalchemy import select

    enriched = dict(payload)
    case_ref_no = payload.get("complaintReferenceNumber") or payload.get("caseRefNo") or payload.get("case_reference_number")

    if case_ref_no:
        try:
            async with AsyncSessionLocal() as session:
                complaint = await find_complaint_by_ref(session, case_ref_no)
                if not complaint:
                    raise HTTPException(status_code=404, detail="Complaint record not found.")

                # Station tenancy check (REM-01 fail-closed)
                if user.get("role") != "developer":
                    user_st_code = user.get("stationCode")
                    if not user_st_code:
                        raise HTTPException(status_code=403, detail="Permission Denied: Officer has no assigned station.")
                    if not complaint.police_station_id:
                        raise HTTPException(status_code=403, detail="Permission Denied: Unassigned station record cannot be accessed.")
                    st_res = await session.execute(select(PoliceStation).where(PoliceStation.station_id == complaint.police_station_id))
                    st_obj = st_res.scalar_one_or_none()
                    if not st_obj or st_obj.station_code.strip().lower() != user_st_code.strip().lower():
                        raise HTTPException(status_code=403, detail="Permission Denied: Cross-station FIR document access is strictly forbidden.")

                if complaint:
                    enriched["complainantName"] = complaint.complainant_name or payload.get("complainantName", "")
                    enriched["fatherHusbandName"] = complaint.father_husband_name or payload.get("fatherHusbandName", "")
                    enriched["complainantAge"] = complaint.complainant_age or payload.get("complainantAge", "")
                    enriched["complainantSex"] = complaint.complainant_sex or payload.get("complainantSex", "")
                    enriched["complainantOccupation"] = complaint.complainant_occupation or payload.get("complainantOccupation", "")
                    enriched["complainantReligion"] = complaint.complainant_religion or payload.get("complainantReligion", "")
                    enriched["complainantCaste"] = complaint.complainant_caste or payload.get("complainantCaste", "")
                    enriched["complainantEmail"] = complaint.complainant_email or payload.get("complainantEmail", "")
                    enriched["complainantPhone"] = complaint.complainant_phone or payload.get("complainantPhone", "")
                    enriched["complainantNationality"] = complaint.complainant_nationality or "India"
                    enriched["complainantPassportNo"] = complaint.complainant_passport_no or ""
                    enriched["complainantPassportDoi"] = complaint.complainant_passport_doi or ""
                    enriched["complainantAddress"] = complaint.complainant_address or payload.get("complainantAddress", "")
                    enriched["complainantSeenHeard"] = complaint.complainant_seen_heard or ""
                    enriched["actAndSection"] = complaint.act_and_section or payload.get("actAndSection", "")
                    enriched["occurrenceDay"] = complaint.occurrence_day or ""
                    enriched["occurrenceFromDate"] = complaint.occurrence_from_date or payload.get("occurrenceFromDate", "")
                    enriched["occurrenceFromTime"] = complaint.occurrence_from_time or payload.get("occurrenceFromTime", "")
                    enriched["occurrenceToDate"] = complaint.occurrence_to_date or ""
                    enriched["occurrenceToTime"] = complaint.occurrence_to_time or ""
                    enriched["infoReceivedDatetime"] = complaint.info_received_datetime or ""
                    enriched["infoType"] = complaint.info_type or "Written"
                    enriched["delayReason"] = complaint.delay_reason or ""
                    enriched["gdEntryNoTime"] = complaint.gd_entry_no_time or ""
                    enriched["placeOfOccurrence"] = complaint.place_of_occurrence or payload.get("placeOfOccurrence", "")
                    enriched["distanceFromPs"] = complaint.distance_direction_from_ps or ""
                    enriched["villageArea"] = complaint.village_area or ""
                    enriched["beatName"] = complaint.beat_name or ""
                    enriched["otherPsJurisdiction"] = complaint.other_ps_jurisdiction or ""
                    enriched["otherDistrict"] = complaint.other_district or ""
                    enriched["accusedDetails"] = complaint.accused_details or []
                    enriched["victimDetails"] = complaint.victim_details or []
                    enriched["propertyStolenDetails"] = complaint.property_stolen_details or ""
                    enriched["propertyTotalValue"] = complaint.property_total_value or ""
                    enriched["inquestUdCaseNo"] = complaint.inquest_ud_case_no or ""
                    enriched["firContents"] = complaint.fir_contents or payload.get("firContents", "")
                    enriched["firDate"] = complaint.fir_date or ""
                    enriched["actionTaken"] = complaint.action_taken or "Investigation"
                    enriched["firReadToComplainant"] = complaint.fir_read_to_complainant or "Yes"
                    enriched["courtDispatchDatetime"] = complaint.court_dispatch_datetime or ""
                    enriched["firCarrierName"] = complaint.fir_carrier_name or ""
                    enriched["shoName"] = complaint.sho_name or ""
                    enriched["shoDesignation"] = complaint.sho_designation or ""
                    enriched["copyToList"] = complaint.copy_to_list or []
                    enriched["status"] = complaint.complaint_status or payload.get("status", "Registered")
                    reg_time_str = format_ist(complaint.created_at) if complaint.created_at else now_display()
                    enriched["receivedOn"] = reg_time_str
                    enriched["registeredOn"] = reg_time_str
                    enriched["registeredAt"] = reg_time_str
                    enriched["dateOfComplaint"] = reg_time_str
                    enriched["formalComplaintLetter"] = (
                        complaint.formal_complaint_letter or
                        payload.get("formalComplaintLetter", "")
                    )
                    raw_docs = (complaint.supporting_documents if (complaint and complaint.supporting_documents) else None)
                    if not raw_docs:
                        raw_docs = payload.get("files") or payload.get("attachedDocuments") or []
                    enriched["files"] = raw_docs
                    enriched["attachedDocuments"] = raw_docs

                    # Fetch Police Station
                    if complaint.police_station_id:
                        st_res = await session.execute(
                            select(PoliceStation).where(PoliceStation.station_id == complaint.police_station_id)
                        )
                        st = st_res.scalar_one_or_none()
                        if st:
                            enriched["stationCode"] = st.station_code or ""
                            enriched["stationName"] = st.station_name or ""
                            enriched["stationNameKn"] = st.station_name or ""
                            enriched["district"] = st.district or ""
                            enriched["districtKn"] = st.district or ""
                            enriched["courtName"] = getattr(st, 'court_name', '') or ""
                            enriched["circleSubDivision"] = getattr(st, 'circle_sub_division', '') or ""

                    # Fetch Receiving Officer from DB if linked
                    officer_populated = False
                    if complaint.receiving_officer_id:
                        off_res = await session.execute(
                            select(User).where(User.user_id == complaint.receiving_officer_id)
                        )
                        off = off_res.scalar_one_or_none()
                        if off:
                            enriched["receivingOfficer"] = off.full_name or ""
                            enriched["receivingOfficerKn"] = off.full_name or ""
                            enriched["receivingOfficerKgid"] = off.kgid_number or ""
                            enriched["receivingOfficerDesignation"] = off.designation or ""
                            enriched["receivingOfficerDesignationKn"] = off.designation or ""
                            officer_populated = True

                    # Fallback: receiving_officer_id is NULL in all existing complaints
                    # Try payload data first (from GET /api/cases which falls back to JWT user)
                    if not officer_populated:
                        off_name = payload.get("receivingOfficer") or payload.get("receivingOfficerKn") or ""
                        off_badge = payload.get("receivingOfficerKgid") or payload.get("receivingOfficerKgid") or ""
                        off_desig = payload.get("receivingOfficerDesignation") or payload.get("receivingOfficerDesignationKn") or ""

                        # If payload doesn't have officer either, try looking up user by kgid_number from JWT
                        if not off_name:
                            try:
                                jwt_user = user
                                if jwt_user:
                                    kgid_number = jwt_user.get("kgidNumber") or jwt_user.get("kgid") or ""
                                    if kgid_number:
                                        u_res = await session.execute(
                                            select(User).where(User.kgid_number == kgid_number)
                                        )
                                        u = u_res.scalar_one_or_none()
                                        if u:
                                            off_name  = u.full_name  or ""
                                            off_badge = u.kgid_number   or ""
                                            off_desig = u.designation or ""
                                    if not off_name:
                                        off_name  = jwt_user.get("name", "")
                                        off_badge = jwt_user.get("kgidNumber", jwt_user.get("kgidNumber", ""))
                                        off_desig = jwt_user.get("designation", jwt_user.get("role", "").replace("_", " ").title())
                            except Exception:
                                pass

                        enriched["receivingOfficer"]          = off_name
                        enriched["receivingOfficerKn"]        = off_name
                        enriched["receivingOfficerKgid"]     = off_badge
                        enriched["receivingOfficerDesignation"]   = off_desig
                        enriched["receivingOfficerDesignationKn"] = off_desig
                        enriched["complainantMobile"]         = getattr(complaint, "mobile_number", "")

                    # Fix supporting_documents duplicates: deduplicate by (name, size)
                    raw_files = complaint.supporting_documents or []
                    seen_files = set()
                    deduped_files = []
                    for f in raw_files:
                        if isinstance(f, dict):
                            key = (f.get("name", ""), f.get("size", 0))
                        else:
                            key = str(f)
                        if key not in seen_files:
                            seen_files.add(key)
                            deduped_files.append(f)
                    enriched["files"] = deduped_files

                    # Editing disabled - no edit history exists
                    enriched["editHistory"] = []
                    enriched["lastEditedByName"] = ""
                    enriched["lastEditedByKgid"] = ""
                    enriched["lastEditedAt"] = ""

        except HTTPException:
            raise
        except Exception as e:
            logger.warning("PDF enrichment from DB failed", exc_info=True)
            enriched.setdefault("editHistory", [])

    else:
        enriched.setdefault("editHistory", [])

    try:
        await ensure_pdf_service_running()
        pdf_service_url = f"http://localhost:{settings.PDF_SERVICE_PORT}/generate-pdf"
        
        # Registration copy PDF must STRICTLY ALWAYS use Kannada language ("kn")
        enriched["language"] = "kn"
        enriched["letterLanguage"] = "kn"
        
        async with httpx.AsyncClient() as client:
            response = await client.post(pdf_service_url, json={
                "type": "registration",
                "data": enriched
            }, headers={"X-Internal-Key": settings.PDF_INTERNAL_KEY}, timeout=30.0)

            if response.status_code != 200:
                raise HTTPException(status_code=response.status_code, detail="PDF service failed: " + response.text)

            import re
            ref_safe = re.sub(r'[^a-zA-Z0-9_\-]', '_', str(case_ref_no or "UNKNOWN"))
            filename = f"Complaint_Registration_{ref_safe}.pdf"
            return StreamingResponse(
                io.BytesIO(response.content),
                media_type="application/pdf",
                headers={"Content-Disposition": f'inline; filename="{filename}"'}
            )
    except HTTPException:
        raise
    except Exception as e:
        logger.error("Registration PDF generation failed", exc_info=True)
        raise HTTPException(status_code=502, detail="Complaint registration PDF rendering service temporarily unavailable. Please retry.")


