import os
import re
import uuid
import json
import logging
import hashlib
import time
from datetime import datetime, date, time as dt_time
from typing import Optional, Dict, Any, List
from fastapi import APIRouter, HTTPException, Request, UploadFile, File, Form, Depends
from fastapi.responses import FileResponse, StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy import select, desc, or_, and_, func, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession

import shutil
import tempfile
import functools
import asyncio
import httpx
import subprocess as _sp

from app.core.config import settings
from app.core.storage import StorageManager
from app.core.database import AsyncSessionLocal
from app.core.timezone import now_ist_naive
from app.models.models import User, Complaint, PoliceStation
from app.models.witness_models import WitnessStatement
from app.core.station_isolation import (
    resolve_user_station_context,
    build_station_query_filter,
    verify_record_station_access,
    register_media_station_file,
    verify_media_file_station_access
)
from audio.processor import clean_audio_file, clean_audio_file_async, get_audio_duration_minutes
from services.witness_service import generate_authentic_witness_statement
from app.api.v1.inquest import resolve_district_details

TEMP_DIR = os.path.join(tempfile.gettempdir(), "kavach_audio")
os.makedirs(TEMP_DIR, exist_ok=True)

STORAGE_WITNESS_DIR = os.path.join(settings.UPLOAD_DIR, "witness")
os.makedirs(STORAGE_WITNESS_DIR, exist_ok=True)

logger = logging.getLogger("kavachai.witness_api")

router = APIRouter(prefix="/api/v1/witness", tags=["AI Witness Statement Workstation"])


# ── Auth Helper ───────────────────────────────────────────────────────────────
def get_current_user(request: Request, allow_query_token: bool = True) -> Optional[dict]:
    auth_header = request.headers.get("Authorization")
    token = None
    if auth_header and auth_header.startswith("Bearer "):
        token = auth_header.split(" ")[1].strip()
    elif request.cookies.get("kavach_token") or request.cookies.get("token"):
        token = request.cookies.get("kavach_token") or request.cookies.get("token")
    elif allow_query_token:
        # Permitted for HTML5 <audio>, <img>, and media streaming elements
        token = request.query_params.get("token") or request.query_params.get("access_token")

    if not token:
        return None
    try:
        from app.core.security import decode_access_token
        decoded = decode_access_token(token, settings.SECRET_KEY)
        if decoded:
            uid = decoded.get("sub") or decoded.get("id") or decoded.get("user_id")
            decoded["id"] = str(uid) if uid else None
            decoded["user_id"] = decoded["id"]
        return decoded
    except Exception:
        return None


async def verify_witness_station_access(user: Optional[dict], witness: WitnessStatement, session) -> bool:
    """Verifies that the authenticated user belongs to the same station as the witness record (BUG-06 & BUG-12)."""
    if not user:
        return False
    user_role = (user.get("role") or "officer").lower()
    if user_role == "developer" and not user.get("stationCode") and not user.get("station"):
        return True

    return await verify_record_station_access(
        user=user,
        record_station_id=witness.station_id,
        record_station_name=witness.police_station_name,
        record_ref_no=witness.witness_ref_no or witness.case_ref_no,
        record_io_id=witness.io_id,
        session=session
    )



# ═══════════════════════════════════════════════════════════════════════════════
# 1. GET /cases-lookup — Link Registered FIRs for Witness Statements
# ═══════════════════════════════════════════════════════════════════════════════
@router.get("/cases-lookup")
async def get_witness_cases_lookup(request: Request):
    """
    Returns registered FIR cases scoped strictly to the current officer's police station.
    Developers see all station cases.
    Provides complete docket metadata for Step 1 of the Witness Statement module.
    """
    user = get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required")

    async with AsyncSessionLocal() as session:
        st_ctx = await resolve_user_station_context(user, session)
        if not st_ctx.get("is_unscoped") and not st_ctx.get("station_ids") and not st_ctx.get("station_codes"):
            return {"status": "success", "cases": []}

        filters = [
            or_(
                func.lower(Complaint.complaint_status) == "registered",
                Complaint.complaint_status != "Draft",
                Complaint.draft_step >= 5
            )
        ]
        # Strict station isolation (BUG-12 fail-closed)
        if not st_ctx.get("is_unscoped"):
            st_filter = Complaint.police_station_id.in_(list(st_ctx["station_ids"]))
            filters.append(st_filter)

        query = (
            select(Complaint)
            .options(selectinload(Complaint.station))
            .where(*filters)
            .order_by(desc(Complaint.created_at))
            .limit(50)
        )

        result = await session.execute(query)
        complaints = result.scalars().all()

        cases_list = []
        for c in complaints:
            ref = c.complaint_reference_number or ""
            crime_no = ref
            crime_yr = c.created_at.year if c.created_at else 2026

            if "/" in ref:
                parts = [p.strip() for p in ref.split("/") if p.strip()]
                if len(parts) >= 3:
                    if len(parts[-1]) == 4 and parts[-1].isdigit():
                        crime_no = parts[-2]
                        try:
                            crime_yr = int(parts[-1])
                        except (ValueError, TypeError):
                            pass
                    elif len(parts[1]) == 4 and parts[1].isdigit():
                        crime_no = parts[2].lstrip("0") or "1"
                        try:
                            crime_yr = int(parts[1])
                        except (ValueError, TypeError):
                            pass
                    else:
                        crime_no = parts[-2]
                elif len(parts) == 2:
                    crime_no = parts[0]
                    try:
                        crime_yr = int(parts[1])
                    except (ValueError, TypeError):
                        pass

            station_name = ""
            if c.station and c.station.station_name:
                station_name = c.station.station_name
            elif user and user.get("station"):
                station_name = user["station"]
            elif c.district:
                station_name = f"{c.district} ಪೊಲೀಸ್ ಠಾಣೆ"

            cases_list.append({
                "id": str(c.complaint_id),
                "case_ref_no": ref,
                "crime_number": str(crime_no),
                "crime_year": crime_yr,
                "police_station": station_name,
                "sections_of_law": c.act_and_section or "",
                "district": c.district or "",
                "place_of_occurrence": c.place_of_occurrence or "",
                "distance_direction_from_ps": c.distance_direction_from_ps or "",
                "village_area": c.village_area or "",
                "beat_name": c.beat_name or "",
                "occurrence_from_date": c.occurrence_from_date or "",
                "occurrence_from_time": c.occurrence_from_time or "",
                "occurrence_to_date": c.occurrence_to_date or "",
                "occurrence_to_time": c.occurrence_to_time or "",
                "complainant_name": c.complainant_name or "",
                "father_husband_name": c.father_husband_name or "",
                "complainant_age": c.complainant_age or "",
                "complainant_occupation": c.complainant_occupation or "",
                "complainant_address": c.complainant_address or "",
                "complainant_phone": c.complainant_phone or "",
                "property_stolen_details": c.property_stolen_details or "",
                "property_total_value": c.property_total_value or "",
                "occurrence_day": c.occurrence_day or "",
                "accused_details": c.accused_details or [],
                "victim_details": c.victim_details or [],
                "fir_contents": c.fir_contents or "",
                "formal_complaint_letter": c.formal_complaint_letter or "",
                "created_at": c.created_at.isoformat() if c.created_at else None
            })

        return {"cases": cases_list}


# ═══════════════════════════════════════════════════════════════════════════════
# 2. POST /preprocess_audio — DeepFilterNet Voice Enhancement & MP3 Conversion
# ═══════════════════════════════════════════════════════════════════════════════
@router.post("/preprocess_audio")
async def preprocess_witness_audio(
    request: Request,
    file: UploadFile = File(...),
    apply_cleaning: str = Form("false")
):
    user = get_current_user(request)
    if user:
        logger.info(f"Witness audio preprocessing for user: {user.get('kgidNumber') or user.get('name')}")

    should_clean = apply_cleaning.lower() in ("true", "1", "yes")
    start_ts = time.time()
    unique_id = uuid.uuid4().hex
    temp_path = None
    cleaned_path = None
    wav_local = None
    mp3_local = None
    success = False

    try:
        ext = os.path.splitext(file.filename)[1].lower() or ".wav"
        temp_path = os.path.join(TEMP_DIR, f"wit_raw_{unique_id}{ext}")
        contents = await file.read()
        if not contents:
            raise HTTPException(status_code=400, detail="Empty audio file uploaded")

        with open(temp_path, "wb") as f:
            f.write(contents)

        loop = asyncio.get_running_loop()

        if should_clean:
            cleaned_path = await clean_audio_file_async(temp_path)
            latency = time.time() - start_ts
            wav_filename = f"WITNESS_ENHANCED_{unique_id}.wav"
            wav_local = os.path.join(TEMP_DIR, wav_filename)
            src = cleaned_path if (cleaned_path and os.path.exists(cleaned_path)) else temp_path
            shutil.copy2(src, wav_local)
            if cleaned_path and cleaned_path != temp_path and os.path.exists(cleaned_path):
                try:
                    os.remove(cleaned_path)
                except Exception:
                    pass

            mp3_filename = f"WITNESS_ENHANCED_{unique_id}.mp3"
            mp3_local = os.path.join(TEMP_DIR, mp3_filename)
            ffmpeg_cmd = ["ffmpeg", "-y", "-i", wav_local, "-vn", "-ar", "44100", "-ac", "2", "-b:a", "128k", mp3_local]
            _sp.run(ffmpeg_cmd, capture_output=True, text=True, timeout=120)

            # Station isolation registration (using module-level imports)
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
                    await register_media_station_file(
                        file_identifier=mp3_filename,
                        session=session,
                        station_id=st_id,
                        station_code=st_code,
                        uploader_id=u_id
                    )

            from app.core.audio_stream_service import upload_audio_to_gcs
            upload_audio_to_gcs(wav_local, wav_filename, subfolder="witness", is_temp=True)
            if os.path.exists(mp3_local):
                upload_audio_to_gcs(mp3_local, mp3_filename, subfolder="witness", is_temp=True)

            wav_proxy = f"/api/v1/witness/audio/{wav_filename}"
            mp3_proxy = f"/api/v1/witness/audio/{mp3_filename}" if os.path.exists(mp3_local) else wav_proxy
            success = True

            return {
                "status": "success",
                "message": "Witness audio voice enhancement completed.",
                "cleaned_audio_path": wav_proxy,
                "preview_audio_path": mp3_proxy,
                "cleaning_applied": True,
                "filename": wav_filename,
                "latency": round(latency, 2)
            }
        else:
            mp3_filename = f"WITNESS_ORIGINAL_{unique_id}.mp3"
            mp3_local = os.path.join(TEMP_DIR, mp3_filename)
            ffmpeg_cmd = ["ffmpeg", "-y", "-i", temp_path, "-vn", "-ar", "44100", "-ac", "2", "-b:a", "128k", mp3_local]
            ffmpeg_res = _sp.run(ffmpeg_cmd, capture_output=True, text=True, timeout=120)
            latency = time.time() - start_ts

            if ffmpeg_res.returncode != 0 or not os.path.exists(mp3_local) or os.path.getsize(mp3_local) < 100:
                shutil.copy2(temp_path, mp3_local)

            from app.core.audio_stream_service import upload_audio_to_gcs
            upload_audio_to_gcs(mp3_local, mp3_filename, subfolder="witness", is_temp=True)

            # Station isolation registration (using module-level imports)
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

            mp3_proxy = f"/api/v1/witness/audio/{mp3_filename}"
            success = True
            return {
                "status": "success",
                "message": "Witness audio converted to seekable MP3.",
                "cleaned_audio_path": mp3_proxy,
                "preview_audio_path": mp3_proxy,
                "cleaning_applied": False,
                "filename": mp3_filename,
                "latency": round(latency, 2)
            }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Witness audio preprocessing error: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail="Audio preprocessing failed on server.")
    finally:
        if temp_path and os.path.exists(temp_path):
            try:
                os.remove(temp_path)
            except Exception:
                pass
        if cleaned_path and cleaned_path != temp_path and os.path.exists(cleaned_path):
            try:
                os.remove(cleaned_path)
            except Exception:
                pass
        if not success:
            if wav_local and os.path.exists(wav_local):
                try:
                    os.remove(wav_local)
                except Exception:
                    pass
            if mp3_local and os.path.exists(mp3_local):
                try:
                    os.remove(mp3_local)
                except Exception:
                    pass


# ═══════════════════════════════════════════════════════════════════════════════
# 3. GET /audio/{filename} — Stream Witness Audio (Range / Partial Content)
# ═══════════════════════════════════════════════════════════════════════════════
@router.get("/audio/{filename}")
async def stream_witness_audio(filename: str, request: Request):
    user = get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required to stream witness audio")
    safe_filename = os.path.basename(filename)
    allowed_exts = {".wav", ".mp3", ".m4a", ".ogg", ".aac", ".webm", ".flac", ".mp4"}
    ext = os.path.splitext(safe_filename)[1].lower()
    if not ext or ext not in allowed_exts:
        raise HTTPException(status_code=400, detail="Invalid audio file extension")

    media_type = "audio/wav" if ext == ".wav" else ("audio/ogg" if ext == ".ogg" else ("audio/webm" if ext == ".webm" else "audio/mpeg"))

    from app.core.database import AsyncSessionLocal
    from app.core.station_isolation import verify_media_file_station_access
    async with AsyncSessionLocal() as session:
        has_access = await verify_media_file_station_access(user, safe_filename, session)
        if not has_access:
            raise HTTPException(
                status_code=403,
                detail="Permission Denied: Cross-station witness audio access is strictly forbidden."
            )

    from app.core.audio_stream_service import stream_module_audio
    local_dirs = [
        STORAGE_WITNESS_DIR,
        settings.AUDIO_UPLOAD_DIR,
        TEMP_DIR,
        os.path.dirname(StorageManager.resolve_file_path(safe_filename)) if StorageManager.resolve_file_path(safe_filename) else ""
    ]
    return await stream_module_audio(
        filename=safe_filename,
        request=request,
        module="witness",
        local_dirs=local_dirs
    )


# ═══════════════════════════════════════════════════════════════════════════════
# 4. GET /{id}/audio — Stream Witness Audio by Record ID
# ═══════════════════════════════════════════════════════════════════════════════
@router.get("/{id}/audio")
async def stream_witness_record_audio(id: str, request: Request):
    user = get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required to stream witness audio")
    rec_id = None
    try:
        rec_id = uuid.UUID(id)
    except Exception:
        pass

    async with AsyncSessionLocal() as session:
        if rec_id:
            res = await session.execute(select(WitnessStatement).where(WitnessStatement.id == rec_id))
        else:
            res = await session.execute(select(WitnessStatement).where(WitnessStatement.witness_ref_no == id))
        p = res.scalar_one_or_none()
        if not p:
            raise HTTPException(status_code=404, detail="Witness statement record not found")
        if not await verify_witness_station_access(user, p, session):
            raise HTTPException(status_code=403, detail="Permission Denied: Cross-station access forbidden")

        audio_candidates = []
        if p.audio_path and not str(p.audio_path).startswith("blob:"):
            audio_candidates.append(p.audio_path)
        if hasattr(p, "audio_url") and p.audio_url and not str(p.audio_url).startswith("blob:"):
            audio_candidates.append(p.audio_url)

        from app.core.audio_stream_service import stream_module_audio
        local_dirs = [STORAGE_WITNESS_DIR, settings.AUDIO_UPLOAD_DIR, TEMP_DIR]

        target_name = None
        for cand in audio_candidates:
            target_name = os.path.basename(str(cand).split("?")[0])
            break
        if not target_name:
            raise HTTPException(
                status_code=404,
                detail="No audio recording attached to this Witness Statement."
            )

        return await stream_module_audio(
            filename=target_name,
            request=request,
            module="witness",
            local_dirs=local_dirs
        )


# ═══════════════════════════════════════════════════════════════════════════════
# 5. POST /transcribe — Speech to Text via Gemini 3.5 Flash
# ═══════════════════════════════════════════════════════════════════════════════
@router.post("/transcribe")
async def transcribe_witness_audio(
    request: Request,
    audio_file: Optional[UploadFile] = File(None),
    file: Optional[UploadFile] = File(None),
    cleaned_audio_path: Optional[str] = Form(None),
    model_name: str = Form("gemini-3.5-flash"),
    transcription_language: str = Form("kn")
):
    user = get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required")

    logger.info(f"Witness audio transcription for user: {user.get('kgidNumber') or user.get('name')}")

    unique_id = uuid.uuid4().hex
    target_path = None
    temp_path = None
    temp_input = None
    should_cleanup = False

    # 1. Check if JSON payload was passed (backward compatibility)
    content_type = request.headers.get("content-type", "")
    if content_type.startswith("application/json"):
        try:
            body = await request.json()
            raw_path = body.get("file_path") or body.get("cleaned_audio_path")
            transcription_language = body.get("language") or transcription_language
            if raw_path:
                cleaned_audio_path = raw_path
        except Exception:
            pass

    # 2. Resolve from cleaned_audio_path (with GCS multi-instance Cloud Run resilience)
    if cleaned_audio_path:
        clean_url = cleaned_audio_path.split("?")[0]
        fname = os.path.basename(clean_url)
        if settings.GCS_BUCKET_NAME and fname:
            try:
                from google.cloud import storage as gcs_storage
                gcs_client = gcs_storage.Client()
                bucket_obj = gcs_client.bucket(settings.GCS_BUCKET_NAME)
                for gcs_prefix in ["audio/temp", "audio/permanent", "media/witness"]:
                    blob = bucket_obj.blob(f"{gcs_prefix}/{fname}")
                    if blob.exists():
                        logger.info("Downloading witness audio from GCS for transcription",
                                    extra={"path": f"{gcs_prefix}/{fname}"})
                        audio_bytes = blob.download_as_bytes()
                        ext = os.path.splitext(fname)[1] or ".wav"
                        temp_path = os.path.join(TEMP_DIR, f"transcribe_{unique_id}{ext}")
                        with open(temp_path, "wb") as f:
                            f.write(audio_bytes)
                        target_path = temp_path
                        should_cleanup = True
                        break
            except Exception as gcs_err:
                logger.warning(f"GCS download failed for witness transcription ({fname}): {gcs_err}")

        if not target_path:
            candidate_paths = [
                os.path.join(STORAGE_WITNESS_DIR, fname),
                os.path.join(settings.AUDIO_UPLOAD_DIR, fname),
                os.path.join(TEMP_DIR, fname),
                StorageManager.resolve_file_path(fname)
            ]
            if os.path.isabs(cleaned_audio_path) and os.path.exists(cleaned_audio_path):
                candidate_paths.insert(0, cleaned_audio_path)

            for cp in candidate_paths:
                if cp and os.path.exists(cp) and os.path.getsize(cp) > 100:
                    target_path = cp
                    break

    # 3. Resolve from directly uploaded file (store in TEMP_DIR)
    input_file = audio_file or file
    if not target_path and input_file:
        fname = input_file.filename or "statement.wav"
        ext = os.path.splitext(fname)[1].lower()
        temp_input = os.path.join(TEMP_DIR, f"wit_direct_{unique_id}{ext}")
        perm_input = os.path.join(STORAGE_WITNESS_DIR, f"wit_direct_{unique_id}{ext}")
        contents = await input_file.read()
        if len(contents) > 0:
            with open(temp_input, "wb") as f:
                f.write(contents)
            try:
                with open(perm_input, "wb") as f:
                    f.write(contents)
            except Exception:
                pass

            if ext == ".wav":
                target_path = temp_input
                cleaned_audio_path = f"/api/v1/witness/audio/{os.path.basename(temp_input)}"
            else:
                mp3_name = f"WITNESS_DIRECT_{unique_id}.mp3"
                mp3_temp = os.path.join(TEMP_DIR, mp3_name)
                mp3_perm = os.path.join(STORAGE_WITNESS_DIR, mp3_name)
                ffmpeg_cmd = ["ffmpeg", "-y", "-i", temp_input, "-vn", "-ar", "44100", "-ac", "2", "-b:a", "128k", mp3_temp]
                _sp.run(ffmpeg_cmd, capture_output=True, text=True, timeout=120)
                if os.path.exists(mp3_temp) and os.path.getsize(mp3_temp) > 100:
                    target_path = mp3_temp
                    try:
                        shutil.copy2(mp3_temp, mp3_perm)
                    except Exception:
                        pass
                else:
                    target_path = temp_input
                cleaned_audio_path = f"/api/v1/witness/audio/{os.path.basename(target_path)}"
            should_cleanup = False

            if target_path and os.path.exists(target_path):
                from app.core.audio_stream_service import upload_audio_to_gcs
                upload_audio_to_gcs(target_path, os.path.basename(target_path), subfolder="witness", is_temp=True)

    if not target_path or not os.path.exists(target_path):
        raise HTTPException(
            status_code=400,
            detail="No valid audio file or path provided for transcription."
        )

    # Station isolation: register uploaded media files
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
            if temp_input and os.path.exists(temp_input):
                await register_media_station_file(
                    file_identifier=os.path.basename(temp_input),
                    session=session,
                    station_id=st_id,
                    station_code=st_code,
                    uploader_id=u_id
                )

    api_key = os.getenv("GEMINI_API_KEY", "")
    chosen_model = model_name or "gemini-3.5-flash"
    if not chosen_model or "gemini" not in chosen_model:
        chosen_model = "gemini-3.5-flash"

    try:
        from services.gemini_service import transcribe_audio_gemini_sync
        loop = asyncio.get_running_loop()
        transcript, latency = await loop.run_in_executor(
            None,
            functools.partial(
                transcribe_audio_gemini_sync,
                api_key,
                target_path,
                chosen_model,
                transcription_language or "kn"
            )
        )
        if transcript:
            transcript = transcript.replace("**", "").replace("*", "")

        # Post-transcription: If target was uncompressed WAV (e.g. DeepFilterNet),
        # ensure compressed MP3 exists for playback/saving and delete heavy temp WAV
        returned_audio_path = cleaned_audio_path
        if target_path.lower().endswith(".wav"):
            base_no_ext = os.path.splitext(os.path.basename(target_path))[0]
            mp3_name = f"{base_no_ext}.mp3"
            mp3_temp = os.path.join(TEMP_DIR, mp3_name)
            if not os.path.exists(mp3_temp):
                ffmpeg_cmd = ["ffmpeg", "-y", "-i", target_path, "-vn", "-ar", "44100", "-ac", "2", "-b:a", "128k", mp3_temp]
                _sp.run(ffmpeg_cmd, capture_output=True, text=True, timeout=120)

            if os.path.exists(mp3_temp):
                from app.core.audio_stream_service import upload_audio_to_gcs
                upload_audio_to_gcs(mp3_temp, mp3_name, subfolder="witness", is_temp=True)

            returned_audio_path = f"/api/v1/witness/audio/{mp3_name}"
            if os.path.exists(target_path) and "temp" in target_path.lower():
                try:
                    os.remove(target_path)
                    logger.info(f"Purged temporary uncompressed WAV post-transcription: {target_path}")
                except Exception:
                    pass

        return {
            "status": "success",
            "transcript": transcript,
            "latency_seconds": round(latency, 2),
            "model": chosen_model,
            "language": transcription_language,
            "cleaned_audio_path": returned_audio_path
        }
    except Exception as e:
        logger.error(f"Witness audio transcription error: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail="Witness audio transcription temporarily unavailable. Please retry.")
    finally:
        if temp_input and temp_input != target_path and os.path.exists(temp_input):
            try:
                os.remove(temp_input)
            except Exception:
                pass
        if should_cleanup and temp_path and os.path.exists(temp_path):
            try:
                os.remove(temp_path)
            except Exception:
                pass

class GenerateWitnessDraftPayload(BaseModel):
    id: Optional[str] = None
    case_ref_no: Optional[str] = None
    crime_number: Optional[str] = None
    crime_year: Optional[int] = 2026
    police_station_name: Optional[str] = None
    district: Optional[str] = None
    sections_of_law: Optional[str] = None
    place_of_occurrence: Optional[str] = None
    complainant_name: Optional[str] = None
    statement_category: Optional[str] = "eye_witness"
    raw_transcript_text: str
    letter_language: Optional[str] = "kn"
    officer_details: Optional[Dict[str, Any]] = None


# ═══════════════════════════════════════════════════════════════════════════════
# 6. POST /generate-draft — AI Demographics Extraction & Statement Generation
# ═══════════════════════════════════════════════════════════════════════════════
@router.post("/generate-draft")
async def generate_witness_draft(request: Request, payload: GenerateWitnessDraftPayload):
    """
    Extracts witness demographics and drafts an authentic Section 180 BNSS statement
    using Gemini 3.5 Flash and VTU case precedents.
    Persists the extracted draft into PostgreSQL and advances to Step 4.
    """
    user = get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required")

    transcript = payload.raw_transcript_text.strip()
    if not transcript:
        raise HTTPException(status_code=400, detail="Transcript text is required for statement generation")

    officer_details = payload.officer_details or {}
    if not officer_details.get("name"):
        officer_details["name"] = user.get("nameKn") or user.get("name") or user.get("fullName") or ""
    if not officer_details.get("designation"):
        officer_details["designation"] = user.get("designationKn") or user.get("designation") or ""
    if not officer_details.get("station"):
        officer_details["station"] = user.get("stationKn") or user.get("station") or payload.police_station_name or ""

    fir_metadata = {
        "crime_number": payload.crime_number or "",
        "crime_year": payload.crime_year or 2026,
        "police_station": payload.police_station_name or officer_details.get("station") or "",
        "district": payload.district or user.get("districtKn") or user.get("district") or "",
        "sections_of_law": payload.sections_of_law or "",
        "place_of_occurrence": payload.place_of_occurrence or "",
        "complainant_name": payload.complainant_name or "",
    }
    complaint_letter = ""

    async with AsyncSessionLocal() as session:
        if payload.case_ref_no or payload.crime_number:
            stmt = select(Complaint)
            if payload.case_ref_no:
                stmt = stmt.where(Complaint.complaint_reference_number == payload.case_ref_no)
            elif payload.crime_number:
                stmt = stmt.where(Complaint.complaint_reference_number.ilike(f"%{payload.crime_number}%"))
            comp_res = await session.execute(stmt)
            comp = comp_res.scalars().first()
            if comp:
                fir_metadata["place_of_occurrence"] = comp.place_of_occurrence or ""
                fir_metadata["village_area"] = comp.village_area or ""
                fir_metadata["beat_name"] = comp.beat_name or ""
                fir_metadata["distance_direction_from_ps"] = comp.distance_direction_from_ps or ""
                fir_metadata["occurrence_day"] = comp.occurrence_day or ""
                fir_metadata["occurrence_from_date"] = str(comp.occurrence_from_date or "")
                fir_metadata["occurrence_from_time"] = str(comp.occurrence_from_time or "")
                fir_metadata["occurrence_to_date"] = str(comp.occurrence_to_date or "")
                fir_metadata["occurrence_to_time"] = str(comp.occurrence_to_time or "")

                fir_metadata["complainant_name"] = comp.complainant_name or ""
                fir_metadata["father_husband_name"] = comp.father_husband_name or ""
                fir_metadata["complainant_age"] = comp.complainant_age or ""
                fir_metadata["complainant_occupation"] = comp.complainant_occupation or ""
                fir_metadata["complainant_address"] = comp.complainant_address or ""
                fir_metadata["complainant_phone"] = comp.complainant_phone or ""

                fir_metadata["accused_details"] = comp.accused_details or []
                fir_metadata["victim_details"] = comp.victim_details or []
                fir_metadata["property_stolen_details"] = comp.property_stolen_details or ""
                fir_metadata["property_total_value"] = comp.property_total_value or ""

                if not fir_metadata["sections_of_law"] and comp.act_and_section:
                    fir_metadata["sections_of_law"] = comp.act_and_section

                # Full narrative contents of registered FIR + Formal complaint letter
                fir_text_parts = []
                if comp.fir_contents and str(comp.fir_contents).strip():
                    fir_text_parts.append(f"REGISTERED FIR NARRATIVE (ಎಫ್.ಐ.ಆರ್. ಸಾರಾಂಶ):\n{comp.fir_contents.strip()}")
                if comp.formal_complaint_letter and str(comp.formal_complaint_letter).strip():
                    fir_text_parts.append(f"FORMAL COMPLAINT LETTER (ದೂರು ಪತ್ರ):\n{comp.formal_complaint_letter.strip()}")
                complaint_letter = "\n\n".join(fir_text_parts) if fir_text_parts else (comp.raw_transcript_text or "")


        # Invoke Gemini 3.5 Flash in background thread
        loop = asyncio.get_running_loop()
        generated = await loop.run_in_executor(
            None,
            functools.partial(
                generate_authentic_witness_statement,
                fir_metadata=fir_metadata,
                complaint_letter=complaint_letter,
                transcript_text=transcript,
                statement_category=payload.statement_category or "eye_witness",
                language=payload.letter_language or "kn",
                officer_details=officer_details
            )
        )

        # Upsert draft record into PostgreSQL
        rec_id = None
        if payload.id:
            try:
                rec_id = uuid.UUID(payload.id)
            except Exception:
                pass

        witness = None
        if rec_id:
            res = await session.execute(
                select(WitnessStatement).where(WitnessStatement.id == rec_id)
            )
            witness = res.scalar_one_or_none()

        if not witness and payload.case_ref_no:
            res = await session.execute(
                select(WitnessStatement).where(
                    and_(
                        WitnessStatement.case_ref_no == payload.case_ref_no,
                        WitnessStatement.status == "draft"
                    )
                ).order_by(desc(WitnessStatement.created_at))
            )
            witness = res.scalars().first()

        if not witness:
            witness = WitnessStatement(
                id=uuid.uuid4(),
                case_ref_no=payload.case_ref_no or "",
                crime_number=payload.crime_number or "",
                crime_year=payload.crime_year or 2026,
                police_station_name=payload.police_station_name or officer_details.get("station") or "",
                district=payload.district or user.get("districtKn") or user.get("district") or "",
                sections_of_law=payload.sections_of_law or fir_metadata.get("sections_of_law") or "",
                statement_category=payload.statement_category or "eye_witness",
                status="draft",
                draft_step=4,
                created_at=now_ist_naive(),
                updated_at=now_ist_naive()
            )
            session.add(witness)

        # Align station_id and io_id with linked case or officer
        if not witness.station_id:
            if payload.case_ref_no:
                c_res = await session.execute(
                    select(Complaint.police_station_id).where(
                        Complaint.complaint_reference_number == payload.case_ref_no
                    ).limit(1)
                )
                c_sid = c_res.scalar_one_or_none()
                if c_sid:
                    witness.station_id = c_sid
            if not witness.station_id and user and user.get("station_id"):
                try:
                    witness.station_id = uuid.UUID(str(user["station_id"]))
                except Exception:
                    pass

        if not witness.io_id and user and user.get("user_id"):
            try:
                witness.io_id = uuid.UUID(str(user["user_id"]))
            except Exception:
                pass

        # Populate demographics
        witness.witness_name = generated.get("witness_name") or ""
        witness.witness_relation_type = generated.get("witness_relation_type") or "ತಂದೆ"
        witness.witness_relative_name = generated.get("witness_relative_name") or ""
        try:
            witness.witness_age = int(generated.get("witness_age")) if generated.get("witness_age") else None
        except Exception:
            pass
        witness.witness_caste = generated.get("witness_caste") or ""
        witness.witness_occupation = generated.get("witness_occupation") or ""
        witness.witness_address = generated.get("witness_address") or ""
        witness.witness_mobile = generated.get("witness_mobile") or ""

        # Populate narrative and closing
        witness.preamble_text = generated.get("preamble_text") or ""
        witness.statement_body_1 = generated.get("statement_body_1") or ""
        witness.statement_body_2 = generated.get("statement_body_2") or ""
        witness.statement_body_3 = generated.get("statement_body_3") or ""
        witness.concluding_formula = generated.get("concluding_formula") or "ಓ.ಹೇ.ಕೇ.ಸ.ಇ."
        witness.full_statement_text = generated.get("full_statement_text") or ""

        # Officer particulars
        witness.io_name = generated.get("io_name") or officer_details.get("name") or ""
        witness.io_designation = generated.get("io_designation") or officer_details.get("designation") or ""
        witness.io_station = generated.get("io_station") or officer_details.get("station") or witness.police_station_name or ""

        witness.statement_category = payload.statement_category or witness.statement_category or "eye_witness"
        witness.raw_transcript_text = transcript
        witness.letter_language = payload.letter_language or "kn"
        witness.draft_step = 4
        witness.statement_date = date.today()
        witness.statement_time = dt_time(now_ist_naive().hour, now_ist_naive().minute)
        witness.updated_at = now_ist_naive()

        await session.commit()
        await session.refresh(witness)

        return {
            "status": "success",
            "id": str(witness.id),
            "witness_ref_no": witness.witness_ref_no or "",
            "draft_step": 4,
            "draftData": {
                "id": str(witness.id),
                "case_ref_no": witness.case_ref_no or "",
                "crime_number": witness.crime_number or "",
                "crime_year": witness.crime_year or 2026,
                "police_station_name": witness.police_station_name or "",
                "district": witness.district or "",
                "sections_of_law": witness.sections_of_law or "",
                "statement_category": witness.statement_category or "eye_witness",
                "category_title_kn": generated.get("category_title_kn") or "ಸಾಕ್ಷಿದಾರರ ಹೇಳಿಕೆ",
                "statement_place": generated.get("statement_place") or witness.district or "",
                "statement_date": generated.get("statement_date") or datetime.now().strftime("%d/%m/%Y"),
                "witness_name": witness.witness_name or "",
                "witness_relation_type": witness.witness_relation_type or "ತಂದೆ",
                "witness_relative_name": witness.witness_relative_name or "",
                "witness_age": witness.witness_age,
                "witness_caste": witness.witness_caste or "",
                "witness_occupation": witness.witness_occupation or "",
                "witness_address": witness.witness_address or "",
                "witness_mobile": witness.witness_mobile or "",
                "preamble_text": witness.preamble_text or "",
                "statement_body_1": witness.statement_body_1 or "",
                "statement_body_2": witness.statement_body_2 or "",
                "statement_body_3": witness.statement_body_3 or "",
                "concluding_formula": witness.concluding_formula or "ಓ.ಹೇ.ಕೇ.ಸ.ಇ.",
                "full_statement_text": witness.full_statement_text or "",
                "io_name": witness.io_name or "",
                "io_designation": witness.io_designation or "",
                "io_station": witness.io_station or "",
                "raw_transcript_text": witness.raw_transcript_text or "",
                "audio_path": witness.audio_path or "",
                "letter_language": witness.letter_language or "kn"
            }
        }


# ═══════════════════════════════════════════════════════════════════════════════
# 7. POST /save-draft — Debounced Auto-Save Witness Statement Draft
# ═══════════════════════════════════════════════════════════════════════════════
@router.post("/save-draft")
@router.post("/draft")
async def save_witness_draft(request: Request):
    user = get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required")

    try:
        payload = await request.json()
    except Exception:
        payload = {}

    async with AsyncSessionLocal() as session:
        record_id = None
        target_id_raw = payload.get("id") or payload.get("witness_id") or payload.get("witnessId")
        if target_id_raw:
            try:
                record_id = uuid.UUID(str(target_id_raw))
            except Exception:
                record_id = None

        witness = None
        if record_id:
            res = await session.execute(select(WitnessStatement).where(WitnessStatement.id == record_id))
            witness = res.scalar_one_or_none()

        if witness and witness.status == "finalized":
            raise HTTPException(
                status_code=403,
                detail="This witness statement has been finalized and registered. It cannot be modified."
            )

        case_ref = payload.get("case_ref_no") or payload.get("caseRefNo")
        if not witness and case_ref:
            res = await session.execute(
                select(WitnessStatement).where(
                    (WitnessStatement.case_ref_no == case_ref) &
                    (WitnessStatement.status == "draft")
                ).order_by(desc(WitnessStatement.updated_at))
            )
            witness = res.scalars().first()

        if not witness:
            new_id = record_id if record_id else uuid.uuid4()
            witness = WitnessStatement(id=new_id)
            session.add(witness)

        # Docket fields
        inc_case_ref = payload.get("case_ref_no") or payload.get("caseRefNo")
        if inc_case_ref and str(inc_case_ref).strip():
            witness.case_ref_no = str(inc_case_ref).strip()

        inc_crime = payload.get("crime_number")
        if inc_crime and str(inc_crime).strip() and str(inc_crime).strip() != "Draft":
            witness.crime_number = str(inc_crime).strip()
        elif not witness.crime_number:
            witness.crime_number = "Draft"

        raw_yr = payload.get("crime_year")
        if raw_yr:
            try:
                witness.crime_year = int(raw_yr)
            except Exception:
                pass
        elif not witness.crime_year:
            witness.crime_year = datetime.now().year

        inc_ps = payload.get("police_station_name")
        if inc_ps and str(inc_ps).strip() and str(inc_ps).strip() != "Police Station":
            witness.police_station_name = str(inc_ps).strip()
        elif not witness.police_station_name:
            witness.police_station_name = (
                (user.get("station") if user else None)
                or (user.get("stationKn") if user else None)
                or "Police Station"
            )

        inc_sec = payload.get("sections_of_law")
        if inc_sec and str(inc_sec).strip() and str(inc_sec).strip() != "Under Investigation":
            witness.sections_of_law = str(inc_sec).strip()
        elif not witness.sections_of_law:
            witness.sections_of_law = "Under Investigation"

        inc_dist = payload.get("district")
        if inc_dist and str(inc_dist).strip():
            witness.district = str(inc_dist).strip()
        elif not witness.district:
            witness.district = (
                (user.get("districtKn") if user else None)
                or (user.get("district") if user else None)
                or ""
            )

        # Category
        cat = payload.get("statement_category") or payload.get("category")
        if cat and str(cat).strip():
            witness.statement_category = str(cat).strip()

        # Transcript
        raw_tr = payload.get("raw_transcript_text") or payload.get("rawTranscriptText")
        if raw_tr is not None:
            witness.raw_transcript_text = str(raw_tr).replace("**", "").replace("*", "").strip()

        # Audio persistence
        clean_audio = payload.get("audio_path") or payload.get("cleaned_audio_path") or payload.get("audio_url")
        if clean_audio and isinstance(clean_audio, str) and not clean_audio.startswith("blob:"):
            witness.audio_path = clean_audio

        if witness.audio_path and not str(witness.audio_path).startswith("blob:"):
            from app.core.audio_stream_service import upload_audio_to_gcs
            clean_ap_name = os.path.basename(str(witness.audio_path).split("?")[0])
            for chk_d in [TEMP_DIR, STORAGE_WITNESS_DIR]:
                chk_f = os.path.join(chk_d, clean_ap_name)
                if os.path.exists(chk_f):
                    upload_audio_to_gcs(chk_f, clean_ap_name, subfolder="witness", is_temp=False)
                    break

            from app.core.station_isolation import register_media_station_file
            st_id = user.get("station_id") or user.get("stationId") if user else None
            st_code = user.get("stationCode") or user.get("station_code") if user else None
            u_id = user.get("id") or user.get("user_id") or user.get("userId") if user else None
            await register_media_station_file(
                file_identifier=os.path.basename(witness.audio_path),
                session=session,
                station_id=st_id,
                station_code=st_code,
                uploader_id=u_id,
                case_ref_no=witness.case_ref_no
            )

        # Demographics
        for fld in ["witness_name", "witness_relation_type", "witness_relative_name",
                    "witness_caste", "witness_occupation", "witness_address", "witness_mobile"]:
            val = payload.get(fld)
            if val is not None and str(val).strip():
                setattr(witness, fld, str(val).strip())

        w_age = payload.get("witness_age")
        if w_age is not None and str(w_age).strip():
            try:
                witness.witness_age = int(w_age)
            except Exception:
                pass

        # Narrative Body
        for fld in ["preamble_text", "statement_body_1", "statement_body_2", "statement_body_3", "full_statement_text"]:
            val = payload.get(fld)
            if val is not None and str(val).strip():
                setattr(witness, fld, str(val).strip())

        witness.concluding_formula = "ಓ.ಹೇ.ಕೇ.ಸ.ಇ."

        # IO Details
        inc_io = payload.get("io_name")
        if inc_io and str(inc_io).strip():
            witness.io_name = str(inc_io).strip()
        elif not witness.io_name:
            witness.io_name = (user.get("nameKn") if user else None) or (user.get("name") if user else None) or ""

        inc_desig = payload.get("io_designation")
        if inc_desig and str(inc_desig).strip():
            witness.io_designation = str(inc_desig).strip()
        elif not witness.io_designation:
            witness.io_designation = (user.get("designationKn") if user else None) or (user.get("designation") if user else None) or ""

        inc_iostn = payload.get("io_station")
        if inc_iostn and str(inc_iostn).strip():
            witness.io_station = str(inc_iostn).strip()
        elif not witness.io_station:
            witness.io_station = witness.police_station_name or ""

        # Language & Step
        if payload.get("statement_language") or payload.get("letter_language"):
            witness.letter_language = payload.get("statement_language") or payload.get("letter_language")

        if payload.get("draft_step") or payload.get("draftStep"):
            witness.draft_step = int(payload.get("draft_step") or payload.get("draftStep"))
        elif not witness.draft_step:
            witness.draft_step = 1

        if witness.status != "finalized":
            if payload.get("status"):
                witness.status = payload.get("status")
            elif not witness.status:
                witness.status = "draft"

        # Supporting Documents
        docs = payload.get("supporting_documents") if payload.get("supporting_documents") is not None else payload.get("files")
        if docs is not None:
            witness.supporting_documents = docs

        # Audio persistence — never nullify existing audio_path if new payload is empty
        clean_audio = payload.get("audio_path") or payload.get("cleaned_audio_path") or payload.get("audio_url")
        if clean_audio and isinstance(clean_audio, str) and not clean_audio.startswith("blob:"):
            witness.audio_path = clean_audio

        # Resolve and align station_id with linked FIR case or authenticated officer
        target_station_id = None
        if witness.case_ref_no:
            c_res = await session.execute(
                select(Complaint.police_station_id).where(
                    Complaint.complaint_reference_number == witness.case_ref_no
                ).limit(1)
            )
            target_station_id = c_res.scalar_one_or_none()

        if not target_station_id and user and user.get("station_id"):
            try:
                target_station_id = uuid.UUID(str(user["station_id"]))
            except Exception:
                pass

        if target_station_id:
            witness.station_id = target_station_id
        elif not witness.station_id:
            st_code = user.get("stationCode") or user.get("station_code") if user else None
            stn = witness.police_station_name or (user.get("station") if user else None)
            st_obj = None
            if st_code:
                st_res = await session.execute(
                    select(PoliceStation).where(
                        (func.lower(PoliceStation.station_code) == func.lower(st_code.strip())) |
                        (PoliceStation.station_code.ilike(f"%{st_code.strip()}%"))
                    ).limit(1)
                )
                st_obj = st_res.scalars().first()
            if not st_obj and stn and str(stn).strip() != "Police Station":
                st_res = await session.execute(
                    select(PoliceStation).where(
                        (PoliceStation.station_name == stn) |
                        (PoliceStation.station_name.ilike(f"%{stn}%"))
                    ).limit(1)
                )
                st_obj = st_res.scalars().first()

            if st_obj:
                witness.station_id = st_obj.station_id
                if not witness.district and st_obj.district:
                    witness.district = st_obj.district

        if not witness.io_id and user.get("user_id"):
            try:
                uid = uuid.UUID(str(user["user_id"]))
                u_check = await session.execute(select(User.user_id).where(User.user_id == uid))
                if u_check.scalar_one_or_none():
                    witness.io_id = uid
            except Exception:
                pass

        witness.statement_date = date.today()
        witness.statement_time = dt_time(now_ist_naive().hour, now_ist_naive().minute)

        await session.commit()
        await session.refresh(witness)

        return {
            "status": "success",
            "id": str(witness.id),
            "witness_ref_no": witness.witness_ref_no or "",
            "draft_step": witness.draft_step,
            "message": "Witness statement draft saved."
        }


# ═══════════════════════════════════════════════════════════════════════════════
# 7. GET /registry — Witness Statements Registry (Paginated, Filtered)
# ═══════════════════════════════════════════════════════════════════════════════
@router.get("/registry")
async def get_witness_registry(
    request: Request,
    page: int = 1,
    page_size: int = 50,
    search: str = "",
    status: str = "",
    status_filter: str = "",
    category_filter: str = ""
):
    user = get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required")

    effective_status = status_filter or status or ""

    async with AsyncSessionLocal() as session:
        # Station filtering: respective station details must be visible only to respective station accounts
        st_ctx = await resolve_user_station_context(user, session)
        if not st_ctx.get("is_unscoped") and not st_ctx.get("station_ids") and not st_ctx.get("station_codes"):
            return {
                "records": [],
                "total": 0,
                "page": page,
                "page_size": page_size,
                "stats": {
                    "total": 0,
                    "draft": 0,
                    "finalized": 0,
                    "today": 0
                }
            }

        filters = []
        st_filter = build_station_query_filter(
            WitnessStatement.station_id,
            WitnessStatement.police_station_name,
            WitnessStatement.witness_ref_no,
            st_ctx
        )
        if st_filter is False:
            return {
                "records": [],
                "total": 0,
                "page": page,
                "page_size": page_size,
                "stats": {"total": 0, "draft": 0, "finalized": 0, "today": 0}
            }
        elif st_filter is not None:
            filters.append(st_filter)

        if effective_status and effective_status.lower() != "all":
            filters.append(func.lower(WitnessStatement.status) == effective_status.lower())

        if category_filter and category_filter.lower() != "all":
            filters.append(WitnessStatement.statement_category == category_filter)

        if search:
            search_term = f"%{search}%"
            filters.append(
                or_(
                    WitnessStatement.crime_number.ilike(search_term),
                    WitnessStatement.witness_ref_no.ilike(search_term),
                    WitnessStatement.witness_name.ilike(search_term),
                    WitnessStatement.witness_relative_name.ilike(search_term),
                    WitnessStatement.io_name.ilike(search_term),
                    WitnessStatement.police_station_name.ilike(search_term)
                )
            )

        # Count total matching records
        count_q = select(func.count(WitnessStatement.id))
        if filters:
            count_q = count_q.where(and_(*filters))
        total_count = (await session.execute(count_q)).scalar() or 0

        # Paginated query
        offset = (page - 1) * page_size
        query = select(WitnessStatement)
        if filters:
            query = query.where(and_(*filters))
        query = query.order_by(desc(WitnessStatement.updated_at)).offset(offset).limit(page_size)

        result = await session.execute(query)
        records = result.scalars().all()

        # Stats counters scoped strictly to current station
        stats_base = [st_filter] if (st_filter is not None and st_filter is not False) else []

        finalized_count = (await session.execute(
            select(func.count(WitnessStatement.id)).where(
                WitnessStatement.status == "finalized", *stats_base
            )
        )).scalar() or 0

        draft_count = (await session.execute(
            select(func.count(WitnessStatement.id)).where(
                WitnessStatement.status == "draft", *stats_base
            )
        )).scalar() or 0

        eye_victim_count = (await session.execute(
            select(func.count(WitnessStatement.id)).where(
                WitnessStatement.statement_category.in_(["eye_witness", "injured_victim"]),
                *stats_base
            )
        )).scalar() or 0

        panch_expert_count = (await session.execute(
            select(func.count(WitnessStatement.id)).where(
                WitnessStatement.statement_category.in_(["panchanama_witness", "expert_witness", "official_witness", "scene_witness"]),
                *stats_base
            )
        )).scalar() or 0

        items = []
        for r in records:
            items.append({
                "id": str(r.id),
                "witness_ref_no": r.witness_ref_no or "",
                "case_ref_no": r.case_ref_no or "",
                "crime_number": r.crime_number or "",
                "crime_year": r.crime_year or 2026,
                "police_station_name": r.police_station_name or "",
                "district": r.district or "",
                "sections_of_law": r.sections_of_law or "",
                "statement_category": r.statement_category or "general_witness",
                "witness_name": r.witness_name or "",
                "witness_relation_type": r.witness_relation_type or "ತಂದೆ",
                "witness_relative_name": r.witness_relative_name or "",
                "witness_age": r.witness_age,
                "witness_caste": r.witness_caste or "",
                "witness_occupation": r.witness_occupation or "",
                "witness_address": r.witness_address or "",
                "witness_mobile": r.witness_mobile or "",
                "preamble_text": r.preamble_text or "",
                "statement_body_1": r.statement_body_1 or "",
                "statement_body_2": r.statement_body_2 or "",
                "statement_body_3": r.statement_body_3 or "",
                "concluding_formula": r.concluding_formula or "",
                "full_statement_text": r.full_statement_text or "",
                "raw_transcript_text": r.raw_transcript_text or "",
                "io_name": r.io_name or "",
                "io_designation": r.io_designation or "",
                "io_station": r.io_station or "",
                "statement_date": r.statement_date.isoformat() if r.statement_date else None,
                "statement_time": r.statement_time.isoformat() if r.statement_time else None,
                "status": r.status or "draft",
                "draft_step": r.draft_step or 1,
                "supporting_documents": r.supporting_documents or [],
                "audio_path": r.audio_path or "",
                "created_at": r.created_at.isoformat() if r.created_at else None,
                "updated_at": r.updated_at.isoformat() if r.updated_at else None
            })

        return {
            "items": items,
            "records": items,
            "total": total_count,
            "page": page,
            "page_size": page_size,
            "total_pages": (total_count + page_size - 1) // page_size if page_size else 1,
            "stats": {
                "finalized": finalized_count,
                "drafts": draft_count,
                "eye_victim": eye_victim_count,
                "panch_expert": panch_expert_count,
                "total": total_count
            }
        }


# ═══════════════════════════════════════════════════════════════════════════════
# 8. GET /{id} — Retrieve Witness Statement Draft or Record by ID
# ═══════════════════════════════════════════════════════════════════════════════
@router.get("/{id}")
async def get_witness_record(request: Request, id: str):
    user = get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required")

    rec_id = None
    try:
        rec_id = uuid.UUID(id)
    except Exception:
        pass

    async with AsyncSessionLocal() as session:
        if rec_id:
            res = await session.execute(
                select(WitnessStatement).where(WitnessStatement.id == rec_id)
            )
        else:
            res = await session.execute(
                select(WitnessStatement).where(WitnessStatement.witness_ref_no == id)
            )
        w = res.scalar_one_or_none()
        if not w:
            raise HTTPException(status_code=404, detail="Witness statement record not found")

        # Station tenancy authorization check (BUG-06 IDOR fix)
        if not await verify_witness_station_access(user, w, session):
            raise HTTPException(status_code=403, detail="Permission Denied: Cross-station witness lookup is forbidden.")

        return {
            "id": str(w.id),
            "case_ref_no": w.case_ref_no or "",
            "witness_ref_no": w.witness_ref_no or "",
            "crime_number": w.crime_number or "",
            "crime_year": w.crime_year or 2026,
            "police_station_name": w.police_station_name or "",
            "district": w.district or "",
            "sections_of_law": w.sections_of_law or "",
            "statement_category": w.statement_category or "general_witness",
            "witness_name": w.witness_name or "",
            "witness_relation_type": w.witness_relation_type or "ತಂದೆ",
            "witness_relative_name": w.witness_relative_name or "",
            "witness_age": w.witness_age,
            "witness_caste": w.witness_caste or "",
            "witness_occupation": w.witness_occupation or "",
            "witness_address": w.witness_address or "",
            "witness_mobile": w.witness_mobile or "",
            "preamble_text": w.preamble_text or "",
            "statement_body_1": w.statement_body_1 or "",
            "statement_body_2": w.statement_body_2 or "",
            "statement_body_3": w.statement_body_3 or "",
            "concluding_formula": w.concluding_formula or "ಓ.ಹೇ.ಕೇ.ಸ.ಇ.",
            "full_statement_text": w.full_statement_text or "",
            "io_name": w.io_name or "",
            "io_designation": w.io_designation or "",
            "io_station": w.io_station or "",
            "statement_date": w.statement_date.isoformat() if w.statement_date else None,
            "statement_time": w.statement_time.isoformat() if w.statement_time else None,
            "audio_path": w.audio_path or "",
            "raw_transcript_text": w.raw_transcript_text or "",
            "supporting_documents": w.supporting_documents or [],
            "status": w.status or "draft",
            "draft_step": w.draft_step or 1,
            "letter_language": w.letter_language or "kn",
            "created_at": w.created_at.isoformat() if w.created_at else None,
            "updated_at": w.updated_at.isoformat() if w.updated_at else None
        }


# ═══════════════════════════════════════════════════════════════════════════════
# 8. POST /upload-evidence — Supporting Evidence & Media Upload with SHA-256
# ═══════════════════════════════════════════════════════════════════════════════
@router.post("/upload-evidence")
async def witness_upload_evidence_file(
    request: Request,
    file: UploadFile = File(...),
    category: str = Form("identity_proof"),
    label: str = Form("")
):
    """
    Saves an evidence file to disk (/storage/media/witness/) immediately on selection
    and returns its permanent storage URI, category, size, and cryptographic SHA-256 hash.
    Matches the exact implementation of Inquest & Panchanama modules.
    """
    user = get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required to upload witness evidence")

    from app.core.evidence_validator import read_and_validate_evidence_upload
    contents, orig_name, raw_ext, detected_subfolder = await read_and_validate_evidence_upload(file)

    from app.core.database import AsyncSessionLocal
    from app.core.station_isolation import (
        resolve_user_station_context,
        register_media_station_file
    )

    async with AsyncSessionLocal() as session:
        user_st = await resolve_user_station_context(user, session)
        if not user_st.get("station_id") and not user_st.get("is_statewide"):
            raise HTTPException(
                status_code=403,
                detail="Permission Denied: Unassigned officers cannot upload evidence."
            )

        sha256_hash = hashlib.sha256(contents).hexdigest()
        ext_dot = f".{raw_ext}" if raw_ext else ".bin"
        safe_filename = f"wit_ev_{int(time.time()*1000)}_{uuid.uuid4().hex[:8]}{ext_dot}"
        local_path = os.path.join(STORAGE_WITNESS_DIR, safe_filename)

        with open(local_path, "wb") as f:
            f.write(contents)

        # Register file with station registry (REM-10)
        await register_media_station_file(
            session=session,
            file_identifier=safe_filename,
            station_id=user_st.get("station_id")
        )

        return {
            "status": "success",
            "file": {
                "name": file.filename,
                "stored_name": safe_filename,
                "path": f"/api/v1/witness/evidence/{safe_filename}",
                "file_url": f"/api/v1/witness/evidence/{safe_filename}",
                "uri": f"/api/v1/witness/evidence/{safe_filename}",
                "url": f"/api/v1/witness/evidence/{safe_filename}",
                "local_path": local_path,
                "hash_sha256": sha256_hash,
                "sha256_hash": sha256_hash,
                "sha256": sha256_hash,
                "size_bytes": len(contents),
                "size": len(contents),
                "category": category,
                "label": label or file.filename,
                "uploaded_at": datetime.now().isoformat()
            }
        }


# ═══════════════════════════════════════════════════════════════════════════════
# 8.5 GET /evidence/{filename} — Serve Evidence File
# ═══════════════════════════════════════════════════════════════════════════════
@router.get("/evidence/{filename:path}")
async def serve_witness_evidence(filename: str, request: Request):
    """
    Streams an evidence file for in-browser preview (PDF, images, audio, video)
    with token authentication, GCS streaming, and Range request support.
    """
    user = get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required to access witness evidence")

    from app.api.v1.media import _stream_media_core
    return await _stream_media_core(request, filename)


# ═══════════════════════════════════════════════════════════════════════════════
# DISTRICT MAP & PDF HELPER
# ═══════════════════════════════════════════════════════════════════════════════
DISTRICT_KN_MAP = {
    "Bagalkote": "ಬಾಗಲಕೋಟೆ",
    "Ballari": "ಬಳ್ಳಾರಿ",
    "Belagavi": "ಬೆಳಗಾವಿ",
    "Belagavi City": "ಬೆಳಗಾವಿ ನಗರ",
    "Bengaluru Urban": "ಬೆಂಗಳೂರು ನಗರ",
    "Bengaluru Rural": "ಬೆಂಗಳೂರು ಗ್ರಾಮಾಂತರ",
    "Bengaluru City": "ಬೆಂಗಳೂರು ನಗರ",
    "Bidar": "ಬೀದರ್",
    "Chamarajanagara": "ಚಾಮರಾಜನಗರ",
    "Chikkamagaluru": "ಚಿಕ್ಕಮಗಳೂರು",
    "Chitradurga": "ಚಿತ್ರದುರ್ಗ",
    "Dakshina Kannada": "ದಕ್ಷಿಣ ಕನ್ನಡ",
    "Davanagere": "ದಾವಣಗೆರೆ",
    "Hubballi-Dharwad": "ಹುಬ್ಬಳ್ಳಿ-ಧಾರವಾಡ",
    "Hubbali-Dharwad": "ಹುಬ್ಬಳ್ಳಿ-ಧಾರವಾಡ",
    "Dharwad": "ಧಾರವಾಡ",
    "Gadag": "ಗದಗ",
    "Hassan": "ಹಾಸನ",
    "Haveri": "ಹಾವೇರಿ",
    "Kalaburagi": "ಕಲಬುರಗಿ",
    "Kodagu": "ಕೊಡಗು",
    "Kolar": "ಕೋಲಾರ",
    "Koppal": "ಕೊಪ್ಪಳ",
    "Mandya": "ಮಂಡ್ಯ",
    "Mysuru": "ಮೈಸೂರು",
    "Mysuru City": "ಮೈಸೂರು ನಗರ",
    "Raichur": "ರಾಯಚೂರು",
    "Ramanagara": "ರಾಮನಗರ",
    "Shivamogga": "ಶಿವಮೊಗ್ಗ",
    "Tumakuru": "ತುಮಕೂರು",
    "Udupi": "ಉಡುಪಿ",
    "Uttara Kannada": "ಉತ್ತರ ಕನ್ನಡ",
    "Vijayanagara": "ವಿಜಯನಗರ",
    "Vijayapura": "ವಿಜಯಪುರ",
    "Yadgir": "ಯಾದಗಿರಿ"
}


def resolve_district_kn(dist: Optional[str]) -> str:
    if not dist:
        return ""
    trimmed = str(dist).strip()
    return DISTRICT_KN_MAP.get(trimmed, trimmed)


def get_pdf_endpoint() -> str:
    """Returns normalized PDF generation endpoint URL without duplicate path segments."""
    raw_url = getattr(settings, "PDF_SERVICE_URL", None) or os.getenv("PDF_SERVICE_URL") or f"http://localhost:{getattr(settings, 'PDF_SERVICE_PORT', 3001)}"
    raw_url = str(raw_url).rstrip("/")
    if not raw_url.endswith("/generate-pdf"):
        raw_url = f"{raw_url}/generate-pdf"
    return raw_url


# ═══════════════════════════════════════════════════════════════════════════════
# 9. POST /finalize — Finalize Witness Statement & Allocate Sequential Reference
# ═══════════════════════════════════════════════════════════════════════════════
@router.post("/finalize")
@router.post("/{witness_id_param}/finalize")
async def finalize_witness_statement(request: Request, payload: Optional[Dict[str, Any]] = None, witness_id_param: Optional[str] = None):
    user = get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required")

    body_payload = {}
    if payload:
        body_payload = payload
    else:
        try:
            body_payload = await request.json()
        except Exception:
            body_payload = {}

    witness_id_raw = witness_id_param or body_payload.get("id") or body_payload.get("witness_id")
    if not witness_id_raw:
        raise HTTPException(status_code=400, detail="id is required")

    try:
        witness_id = uuid.UUID(str(witness_id_raw))
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid witness ID")

    async with AsyncSessionLocal() as session:
        res = await session.execute(select(WitnessStatement).where(WitnessStatement.id == witness_id))
        witness = res.scalar_one_or_none()
        if not witness:
            raise HTTPException(status_code=404, detail="Witness statement record not found")

        # Verify station scoping
        if not await verify_witness_station_access(user, witness, session):
            raise HTTPException(status_code=403, detail="Permission Denied: Cross-station witness finalization is forbidden.")

        # Reconcile station_id with linked FIR case or authenticated officer if needed
        target_station_id = None
        if witness.case_ref_no:
            c_res = await session.execute(
                select(Complaint.police_station_id).where(
                    Complaint.complaint_reference_number == witness.case_ref_no
                ).limit(1)
            )
            target_station_id = c_res.scalar_one_or_none()

        if not target_station_id and user and user.get("station_id"):
            try:
                target_station_id = uuid.UUID(str(user["station_id"]))
            except Exception:
                pass

        if target_station_id:
            witness.station_id = target_station_id

        # Idempotent check: if already finalized with ref number, return directly
        if witness.status == "finalized" and witness.witness_ref_no:
            return {
                "status": "success",
                "witness_ref_no": witness.witness_ref_no,
                "id": str(witness.id),
                "message": f"Witness statement already finalized: {witness.witness_ref_no}"
            }

        raw_c_no = str(witness.crime_number).strip() if witness.crime_number else "0"
        clean_c_no = raw_c_no.split("/")[0].strip() if "/" in raw_c_no else raw_c_no
        clean_c_yr = int(witness.crime_year) if witness.crime_year else datetime.now().year

        # Promote audio from TEMP_DIR to STORAGE_WITNESS_DIR for permanent storage
        raw_audio = witness.audio_path
        if raw_audio and not str(raw_audio).startswith("blob:"):
            clean_name = os.path.basename(str(raw_audio).split("?")[0])
            base_no_ext, ext = os.path.splitext(clean_name)
            mp3_name = f"{base_no_ext}.mp3" if ext.lower() == ".wav" else clean_name
            temp_mp3 = os.path.join(TEMP_DIR, mp3_name)
            temp_wav = os.path.join(TEMP_DIR, clean_name)
            perm_mp3 = os.path.join(STORAGE_WITNESS_DIR, mp3_name)

            alias_candidates = [temp_mp3, perm_mp3, temp_wav]
            stem = base_no_ext
            for pfx in ["wit_direct_", "WITNESS_DIRECT_", "WITNESS_ORIGINAL_"]:
                if stem.startswith(pfx):
                    uuid_part = stem[len(pfx):]
                    alias_candidates.extend([
                        os.path.join(TEMP_DIR, f"wit_direct_{uuid_part}.mp3"),
                        os.path.join(TEMP_DIR, f"wit_direct_{uuid_part}.webm"),
                        os.path.join(TEMP_DIR, f"wit_direct_{uuid_part}.wav"),
                        os.path.join(STORAGE_WITNESS_DIR, f"wit_direct_{uuid_part}.mp3"),
                        os.path.join(STORAGE_WITNESS_DIR, f"wit_direct_{uuid_part}.webm"),
                        os.path.join(STORAGE_WITNESS_DIR, f"wit_direct_{uuid_part}.wav"),
                        os.path.join(STORAGE_WITNESS_DIR, f"WITNESS_DIRECT_{uuid_part}.mp3"),
                    ])

            found_src = None
            for cand in alias_candidates:
                if cand and os.path.exists(cand) and os.path.getsize(cand) > 100:
                    found_src = cand
                    break

            if found_src and found_src != perm_mp3:
                src_ext = os.path.splitext(found_src)[1].lower()
                if src_ext == ".mp3":
                    shutil.copy2(found_src, perm_mp3)
                else:
                    ffmpeg_cmd = ["ffmpeg", "-y", "-i", found_src, "-vn", "-ar", "44100", "-ac", "2", "-b:a", "128k", perm_mp3]
                    _sp.run(ffmpeg_cmd, capture_output=True, text=True, timeout=120)

            if os.path.exists(perm_mp3):
                witness.audio_path = f"/api/v1/witness/audio/{mp3_name}"
                from app.core.audio_stream_service import upload_audio_to_gcs
                upload_audio_to_gcs(perm_mp3, mp3_name, subfolder="witness", is_temp=False)

                from app.core.station_isolation import register_media_station_file
                st_id = user.get("station_id") or user.get("stationId") if user else None
                st_code = user.get("stationCode") or user.get("station_code") if user else None
                u_id = user.get("id") or user.get("user_id") or user.get("userId") if user else None
                await register_media_station_file(
                    file_identifier=mp3_name,
                    session=session,
                    station_id=st_id,
                    station_code=st_code,
                    uploader_id=u_id
                )

        # Detect PostgreSQL dialect for advisory transaction locking (fail-safe)
        is_postgres = False
        try:
            bind = getattr(session, "bind", None)
            if bind is None and hasattr(session, "get_bind"):
                get_bind_fn = getattr(session, "get_bind")
                if callable(get_bind_fn):
                    raw_bind = get_bind_fn()
                    if asyncio.iscoroutine(raw_bind):
                        raw_bind.close()
                    else:
                        bind = raw_bind
            if bind is not None and getattr(bind, "dialect", None) is not None:
                dialect_name = getattr(bind.dialect, "name", "")
                if dialect_name == "postgresql":
                    is_postgres = True
                elif settings.is_production:
                    logger.error(
                        "Non-PostgreSQL dialect '%s' encountered during witness finalization in production",
                        dialect_name
                    )
                    await session.rollback()
                    raise HTTPException(
                        status_code=500,
                        detail="Database configuration error: invalid database engine in production environment."
                    )
                else:
                    is_postgres = False
            elif settings.is_production:
                is_postgres = True
        except HTTPException:
            raise
        except Exception as dialect_err:
            logger.error(
                "Failed to identify database dialect for witness concurrency lock: %s",
                dialect_err,
                exc_info=True
            )
            await session.rollback()
            raise HTTPException(
                status_code=500,
                detail="Database configuration error: unable to establish secure transaction context."
            )

        lock_station_key = str(witness.station_id or witness.police_station_name or "global")
        lock_identifier = f"witness_finalization:{lock_station_key}:{clean_c_no}:{clean_c_yr}"

        ref_no = None
        max_attempts = 5
        st_condition = (WitnessStatement.station_id == witness.station_id) if witness.station_id else True

        for attempt in range(max_attempts):
            if is_postgres:
                try:
                    await session.execute(
                        text("SELECT pg_advisory_xact_lock(hashtext(:lock_id))"),
                        {"lock_id": lock_identifier}
                    )
                except Exception as lock_err:
                    logger.error(
                        "Failed to acquire PostgreSQL advisory transaction lock for witness finalization: %s",
                        lock_err,
                        extra={"witness_id": str(witness_id), "lock_identifier": lock_identifier, "attempt": attempt},
                        exc_info=True
                    )
                    await session.rollback()
                    raise HTTPException(
                        status_code=500,
                        detail="Unable to secure lock for witness finalization. Please retry."
                    )

            count_result = await session.execute(
                select(func.count(WitnessStatement.id)).where(
                    WitnessStatement.crime_number == witness.crime_number,
                    WitnessStatement.crime_year == clean_c_yr,
                    st_condition,
                    WitnessStatement.status == "finalized"
                )
            )
            existing_count = count_result.scalar() or 0
            seq = existing_count + 1

            candidate_ref = f"WS/{clean_c_no}/{clean_c_yr}/{seq:02d}"
            while True:
                existing_chk = await session.execute(
                    select(WitnessStatement.id).where(
                        st_condition,
                        WitnessStatement.witness_ref_no == candidate_ref
                    )
                )
                if not existing_chk.scalar_one_or_none():
                    break
                seq += 1
                candidate_ref = f"WS/{clean_c_no}/{clean_c_yr}/{seq:02d}"

            ref_no = candidate_ref
            witness.witness_ref_no = ref_no
            witness.status = "finalized"
            witness.draft_step = 6
            witness.updated_at = now_ist_naive()

            try:
                await session.commit()
                await session.refresh(witness)
                break
            except IntegrityError:
                await session.rollback()
                witness.witness_ref_no = None
                witness.status = "draft"
                witness.draft_step = 5
                if attempt == max_attempts - 1:
                    logger.error(
                        "Witness finalization failed after max retries due to reference collision",
                        extra={"witness_id": str(witness_id), "ref_no": ref_no}
                    )
                    raise HTTPException(
                        status_code=409,
                        detail="Concurrent conflict: witness reference collision after maximum retry attempts. Please retry finalization."
                    )
                await asyncio.sleep(0.05 * (2 ** attempt))

        return {
            "status": "success",
            "witness_ref_no": ref_no,
            "id": str(witness.id),
            "message": f"Witness statement officially finalized: {ref_no}"
        }


# ═══════════════════════════════════════════════════════════════════════════════
# 10. GET /{id}/pdf & /pdf/{id} — Stream Vector Witness Statement PDF
# ═══════════════════════════════════════════════════════════════════════════════
@router.get("/{id}/pdf")
@router.get("/pdf/{id}")
async def stream_witness_pdf(id: str, request: Request):
    user = get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required")

    id_clean = id.strip()

    rec_id = None
    try:
        rec_id = uuid.UUID(id_clean)
    except Exception:
        pass

    async with AsyncSessionLocal() as session:
        witness = None
        if rec_id:
            res = await session.execute(
                select(WitnessStatement).where(WitnessStatement.id == rec_id)
            )
            witness = res.scalar_one_or_none()

        if not witness:
            res = await session.execute(
                select(WitnessStatement).where(WitnessStatement.witness_ref_no == id_clean)
            )
            witness = res.scalar_one_or_none()

        if not witness:
            raise HTTPException(status_code=404, detail="Witness statement record not found")

        # Station tenancy authorization check (BUG-04)
        if not await verify_witness_station_access(user, witness, session):
            raise HTTPException(status_code=403, detail="Permission Denied: Cross-station access forbidden")

        # Resolve district if empty
        effective_district = witness.district or ""
        if not effective_district:
            if witness.station_id:
                st_res = await session.execute(select(PoliceStation).where(PoliceStation.station_id == witness.station_id))
                st_obj = st_res.scalar_one_or_none()
                if st_obj and st_obj.district:
                    effective_district = st_obj.district
            elif witness.police_station_name:
                st_res = await session.execute(
                    select(PoliceStation).where(
                        (PoliceStation.station_name == witness.police_station_name) |
                        (PoliceStation.station_name.ilike(f"%{witness.police_station_name}%"))
                    ).limit(1)
                )
                st_obj = st_res.scalars().first()
                if st_obj and st_obj.district:
                    effective_district = st_obj.district
            if not effective_district and user:
                effective_district = user.get("districtKn") or user.get("district") or ""
        
        dist_en, dist_kn, header_dist_kn, header_dist_en = resolve_district_details(effective_district)

        pdf_data = {
            "type": "witness",
            "data": {
                "id": str(witness.id),
                "witness_ref_no": witness.witness_ref_no or "",
                "case_ref_no": witness.case_ref_no or "",
                "crime_number": witness.crime_number or "",
                "crime_year": witness.crime_year or 2026,
                "police_station_name": witness.police_station_name or "",
                "district": dist_kn or effective_district,
                "district_en": dist_en,
                "district_kn": dist_kn,
                "header_district_kn": header_dist_kn,
                "header_district_en": header_dist_en,
                "sections_of_law": witness.sections_of_law or "",
                "statement_category": witness.statement_category or "general_witness",
                "witness_name": witness.witness_name or "",
                "witness_relation_type": witness.witness_relation_type or "ತಂದೆ",
                "witness_relative_name": witness.witness_relative_name or "",
                "witness_age": witness.witness_age,
                "witness_caste": witness.witness_caste or "",
                "witness_occupation": witness.witness_occupation or "",
                "witness_address": witness.witness_address or "",
                "witness_mobile": witness.witness_mobile or "",
                "preamble_text": witness.preamble_text or "",
                "statement_body_1": witness.statement_body_1 or "",
                "statement_body_2": witness.statement_body_2 or "",
                "statement_body_3": witness.statement_body_3 or "",
                "concluding_formula": witness.concluding_formula or "ಓ.ಹೇ.ಕೇ.ಸ.ಇ.",
                "full_statement_text": witness.full_statement_text or "",
                "io_name": witness.io_name or "",
                "io_designation": witness.io_designation or "",
                "io_station": witness.io_station or witness.police_station_name or "",
                "statement_date": witness.statement_date.strftime("%d-%m-%Y") if witness.statement_date else "",
                "letter_language": witness.letter_language or "kn",
                "supporting_documents": witness.supporting_documents or [],
                "status": witness.status
            }
        }

    # Call PDF service
    pdf_url = get_pdf_endpoint()
    headers = {"Content-Type": "application/json", "x-internal-key": os.getenv("PDF_INTERNAL_KEY", "kavach_pdf_dev_key_2026")}

    try:
        async with httpx.AsyncClient(timeout=60.0) as client:
            resp = await client.post(pdf_url, json=pdf_data, headers=headers)
            if resp.status_code != 200:
                logger.error(f"PDF service error: {resp.status_code} — {resp.text[:500]}")
                raise HTTPException(status_code=502, detail="PDF generation failed")

            safe_ref = (witness.witness_ref_no or str(witness.id)).replace("/", "_")
            return StreamingResponse(
                iter([resp.content]),
                media_type="application/pdf",
                headers={
                    "Content-Disposition": f'inline; filename="Witness_Statement_{safe_ref}.pdf"',
                    "Cache-Control": "no-cache"
                }
            )
    except httpx.ConnectError:
        raise HTTPException(status_code=503, detail="PDF service unavailable")
    except Exception as e:
        logger.error(f"PDF generation error: {e}", exc_info=True)
        raise HTTPException(status_code=502, detail="Witness statement PDF rendering microservice temporarily unavailable. Please retry.")


# ═══════════════════════════════════════════════════════════════════════════════
# 11. DELETE /{id:path} — Delete Witness Statement Record (UUID or Ref)
# ═══════════════════════════════════════════════════════════════════════════════
@router.delete("/{id:path}")
async def delete_witness_record(request: Request, id: str):
    user = get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required")
    from app.api.v1.auth_cases import _is_senior
    if not _is_senior(user):
        raise HTTPException(
            status_code=403,
            detail="Permission Denied: Only Senior Officers (Sub-Inspector, Inspector, SHO) can delete Witness Statements."
        )

    rec_id = None
    try:
        rec_id = uuid.UUID(id.strip())
    except Exception:
        pass

    async with AsyncSessionLocal() as session:
        if rec_id:
            res = await session.execute(select(WitnessStatement).where(WitnessStatement.id == rec_id))
        else:
            res = await session.execute(select(WitnessStatement).where(WitnessStatement.witness_ref_no == id.strip()))
        witness = res.scalar_one_or_none()
        if not witness:
            raise HTTPException(status_code=404, detail="Witness statement record not found")

        # Station isolation: officers/admins can only delete records from their own station
        if not await verify_witness_station_access(user, witness, session):
            raise HTTPException(status_code=403, detail="Permission Denied: Cross-station deletion is forbidden.")

        # Statutory immutability: Finalized statutory records cannot be deleted under BNSS / Police Act
        if (witness.status or "").strip().lower() == "finalized":
            raise HTTPException(
                status_code=403,
                detail="Statutory Prohibition: Finalized Witness Statements cannot be deleted under BNSS / Police Act."
            )

        await session.delete(witness)
        await session.commit()

        return {"status": "success", "message": "Witness statement deleted successfully"}


