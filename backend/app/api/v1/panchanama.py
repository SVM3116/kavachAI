import os
import re
import uuid
import json
import logging
import hashlib
import time
import httpx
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
import subprocess as _sp
from audio.processor import clean_audio_file, clean_audio_file_async, get_audio_duration_minutes

from app.core.config import settings
from app.core.storage import StorageManager
from app.core.database import AsyncSessionLocal
from app.core.timezone import now_ist_naive
from app.models.models import User, Complaint, PoliceStation
from app.models.panchanama_models import Panchanama, PanchanamaPanch
from app.core.station_isolation import (
    resolve_user_station_context,
    build_station_query_filter,
    verify_record_station_access,
    register_media_station_file,
    verify_media_file_station_access
)
from app.api.v1.auth_cases import resolve_receiving_officer_id
from app.api.v1.inquest import resolve_district_details
from services.panchanama_service import (
    extract_panchanama_data,
    transcribe_audio_gemini_sync,
    generate_authentic_panchanama_draft,
    transliterate_officer_name_kn,
    transliterate_officer_designation_kn,
    synthesize_companion_docs,
    parse_boundaries_from_kannada_text
)

TEMP_DIR = os.path.join(tempfile.gettempdir(), "kavach_audio")
os.makedirs(TEMP_DIR, exist_ok=True)

logger = logging.getLogger("kavachai.panchanama_api")

router = APIRouter(prefix="/api/v1/panchanama", tags=["AI Panchanama Workstation"])

def get_pdf_endpoint() -> str:
    """Returns normalized PDF generation endpoint URL without duplicate path segments."""
    raw_url = getattr(settings, "PDF_SERVICE_URL", None) or os.getenv("PDF_SERVICE_URL") or f"http://localhost:{getattr(settings, 'PDF_SERVICE_PORT', 3001)}"
    raw_url = str(raw_url).rstrip("/")
    if not raw_url.endswith("/generate-pdf"):
        raw_url = f"{raw_url}/generate-pdf"
    return raw_url

STORAGE_PANCHANAMA_DIR = os.path.join(settings.UPLOAD_DIR, "panchanama")
os.makedirs(STORAGE_PANCHANAMA_DIR, exist_ok=True)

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


async def verify_panchanama_station_access(user: Optional[dict], panchanama: Panchanama, session) -> bool:
    """Verifies that the authenticated user belongs to the same station as the panchanama record (BUG-06 & BUG-12)."""
    if not user:
        return False
    user_role = (user.get("role") or "officer").lower()
    if user_role == "developer" and not user.get("stationCode") and not user.get("station"):
        return True

    return await verify_record_station_access(
        user=user,
        record_station_id=panchanama.station_id,
        record_station_name=panchanama.police_station_name,
        record_ref_no=panchanama.panchanama_ref_no,
        record_io_id=panchanama.io_id,
        session=session
    )



# ── Pydantic Request Models ───────────────────────────────────────────────────
class TranscribeRequest(BaseModel):
    file_path: str
    language: str = "kn"
    model: str = "gemini-3.5-flash"

class GenerateDraftRequest(BaseModel):
    fir_metadata: Optional[Dict[str, Any]] = {}
    complaint_letter: Optional[str] = ""
    transcript_text: str
    panchanama_type: str = "spot_panchanama"
    language: str = "kn"
    officer_details: Optional[Dict[str, Any]] = None

class ExtractRequest(BaseModel):
    complaint_letter: Optional[str] = ""
    fir_metadata: Optional[Dict[str, Any]] = {}
    final_edited_transcript: str
    panchanama_type: str = "spot_panchanama"

class PanchPayload(BaseModel):
    panch_order: Optional[int] = 1
    full_name: Optional[str] = ""
    father_name: Optional[str] = ""
    age: Optional[Any] = None
    caste: Optional[str] = ""
    occupation: Optional[str] = ""
    address: Optional[str] = ""
    mobile_number: Optional[str] = ""

class SaveDraftPayload(BaseModel):
    id: Optional[str] = None
    case_ref_no: Optional[str] = None
    panchanama_ref_no: Optional[str] = None
    crime_number: Optional[str] = ""
    crime_year: Optional[int] = None
    police_station_name: Optional[str] = ""
    sections_of_law: Optional[str] = ""
    panchanama_type: Optional[str] = "spot_panchanama"
    inspection_date: Optional[str] = None
    start_time: Optional[str] = None
    end_time: Optional[str] = None
    io_name: Optional[str] = None
    io_designation: Optional[str] = None
    complainant_name: Optional[str] = None
    complaint_letter_text: Optional[str] = None
    body_paragraph_1: Optional[str] = None
    body_paragraph_2: Optional[str] = None
    concluding_paragraph: Optional[str] = None
    raw_transcript_text: Optional[str] = None
    type_specific_data: Optional[Dict[str, Any]] = {}
    panchas: Optional[List[Any]] = []
    supporting_documents: Optional[List[Any]] = []
    audio_path: Optional[str] = None
    companion_docs: Optional[Dict[str, Any]] = {}
    draft_step: Optional[int] = 1
    letter_language: Optional[str] = "kn"
    status: Optional[str] = "draft"



# ═══════════════════════════════════════════════════════════════════════════════
# 1. GET /cases-lookup — Auto-fill Step 1 from registered FIRs
# ═══════════════════════════════════════════════════════════════════════════════
@router.get("/cases-lookup")
async def get_cases_lookup(request: Request):
    """
    Returns registered police complaints/FIRs for linking into Step 1,
    strictly filtered to the logged-in officer's assigned police station.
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
                    # Pattern 1: STATION/SEQ/YEAR (e.g. "BGM-APMC-002/1/2026")
                    if len(parts[-1]) == 4 and parts[-1].isdigit():
                        crime_no = parts[-2]
                        try:
                            crime_yr = int(parts[-1])
                        except (ValueError, TypeError):
                            pass
                    # Pattern 2: STATION/YEAR/SEQ (e.g. "BGM-UDY-001/2026/000005")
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
                "complaint_letter": c.formal_complaint_letter or c.fir_contents or c.raw_transcript_text or "",
                "accused_details": c.accused_details or [],
                "victim_details": c.victim_details or [],
                "fir_contents": c.fir_contents or c.formal_complaint_letter or "",
                "delay_reason": c.delay_reason or "",
                "inquest_ud_case_no": c.inquest_ud_case_no or "",
                "created_at": c.created_at.isoformat() if c.created_at else None
            })

        return {"cases": cases_list}


# ═══════════════════════════════════════════════════════════════════════════════
# 2. POST /upload-media — Field Audio/Video/Image Upload
# ═══════════════════════════════════════════════════════════════════════════════
@router.post("/upload-media")
async def upload_panchanama_media(
    request: Request,
    file: UploadFile = File(...),
    media_type: str = Form("audio") # audio, video, photo
):
    user = get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required")

    contents = await file.read()
    if not contents:
        raise HTTPException(status_code=400, detail="Empty file uploaded")

    # Compute SHA-256 hash for forensic chain of custody
    sha256_hash = hashlib.sha256(contents).hexdigest()
    
    ext = os.path.splitext(file.filename)[1].lower() or ".wav"
    safe_filename = f"panch_{int(time.time()*1000)}_{uuid.uuid4().hex[:8]}{ext}"
    local_path = os.path.join(STORAGE_PANCHANAMA_DIR, safe_filename)

    with open(local_path, "wb") as f:
        f.write(contents)

    logger.info(f"Panchanama media saved: {local_path} (Hash: {sha256_hash[:16]}...)")

    from app.core.database import AsyncSessionLocal
    from app.core.station_isolation import register_media_station_file
    if user:
        st_id = user.get("station_id") or user.get("stationId")
        st_code = user.get("stationCode") or user.get("station_code")
        u_id = user.get("id") or user.get("user_id") or user.get("sub")
        async with AsyncSessionLocal() as session:
            await register_media_station_file(
                file_identifier=safe_filename,
                session=session,
                station_id=st_id,
                station_code=st_code,
                uploader_id=u_id
            )

    return {
        "file_path": local_path,
        "filename": safe_filename,
        "media_type": media_type,
        "hash_sha256": sha256_hash,
        "size_bytes": len(contents)
    }


# ═══════════════════════════════════════════════════════════════════════════════
# 2.5 POST /preprocess_audio — DeepFilterNet Voice Enhancement & MP3 Conversion
# ═══════════════════════════════════════════════════════════════════════════════
@router.post("/preprocess_audio")
async def preprocess_panchanama_audio(
    request: Request,
    file: UploadFile = File(...),
    apply_cleaning: str = Form("false")
):
    user = get_current_user(request)
    if user:
        logger.info(f"Panchanama audio preprocessing for user: {user.get('kgidNumber') or user.get('name')}")

    should_clean = apply_cleaning.lower() in ("true", "1", "yes")
    start_time = time.time()
    unique_id = uuid.uuid4().hex

    temp_path = None
    cleaned_path = None
    wav_local = None
    mp3_local = None
    success = False

    try:
        ext = os.path.splitext(file.filename)[1].lower() or ".wav"
        temp_path = os.path.join(TEMP_DIR, f"panch_raw_{unique_id}{ext}")
        contents = await file.read()
        if not contents:
            raise HTTPException(status_code=400, detail="Empty audio file uploaded")

        with open(temp_path, "wb") as f:
            f.write(contents)

        loop = asyncio.get_running_loop()

        # PATH A: DeepFilterNet cleaning
        if should_clean:
            cleaned_path = await clean_audio_file_async(temp_path)
            latency = time.time() - start_time
            wav_filename = f"PANCHANAMA_ENHANCED_{unique_id}.wav"
            wav_local = os.path.join(TEMP_DIR, wav_filename)
            src = cleaned_path if (cleaned_path and os.path.exists(cleaned_path)) else temp_path
            shutil.copy2(src, wav_local)
            if cleaned_path and cleaned_path != temp_path and os.path.exists(cleaned_path):
                try:
                    os.remove(cleaned_path)
                except Exception:
                    pass

            # MP3 for preview
            mp3_filename = f"PANCHANAMA_ENHANCED_{unique_id}.mp3"
            mp3_local = os.path.join(TEMP_DIR, mp3_filename)
            ffmpeg_cmd = ["ffmpeg", "-y", "-i", wav_local, "-vn", "-ar", "44100", "-ac", "2", "-b:a", "128k", mp3_local]
            _sp.run(ffmpeg_cmd, capture_output=True, text=True, timeout=120)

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
                    await register_media_station_file(
                        file_identifier=mp3_filename,
                        session=session,
                        station_id=st_id,
                        station_code=st_code,
                        uploader_id=u_id
                    )

            from app.core.audio_stream_service import upload_audio_to_gcs
            upload_audio_to_gcs(wav_local, wav_filename, subfolder="panchanama", is_temp=True)
            if os.path.exists(mp3_local):
                upload_audio_to_gcs(mp3_local, mp3_filename, subfolder="panchanama", is_temp=True)

            wav_proxy = f"/api/v1/panchanama/audio/{wav_filename}"
            mp3_proxy = f"/api/v1/panchanama/audio/{mp3_filename}" if os.path.exists(mp3_local) else wav_proxy
            success = True

            return {
                "status": "success",
                "message": "Panchanama audio voice enhancement completed.",
                "cleaned_audio_path": wav_proxy,
                "preview_audio_path": mp3_proxy,
                "cleaning_applied": True,
                "filename": wav_filename,
                "latency": round(latency, 2)
            }
        else:
            # PATH B: Direct MP3 conversion in TEMP_DIR
            mp3_filename = f"PANCHANAMA_ORIGINAL_{unique_id}.mp3"
            mp3_local = os.path.join(TEMP_DIR, mp3_filename)
            ffmpeg_cmd = ["ffmpeg", "-y", "-i", temp_path, "-vn", "-ar", "44100", "-ac", "2", "-b:a", "128k", mp3_local]
            ffmpeg_res = _sp.run(ffmpeg_cmd, capture_output=True, text=True, timeout=120)
            latency = time.time() - start_time

            if ffmpeg_res.returncode != 0 or not os.path.exists(mp3_local) or os.path.getsize(mp3_local) < 100:
                shutil.copy2(temp_path, mp3_local)

            from app.core.audio_stream_service import upload_audio_to_gcs
            upload_audio_to_gcs(mp3_local, mp3_filename, subfolder="panchanama", is_temp=True)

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

            mp3_proxy = f"/api/v1/panchanama/audio/{mp3_filename}"
            success = True
            return {
                "status": "success",
                "message": "Panchanama audio converted to seekable MP3.",
                "cleaned_audio_path": mp3_proxy,
                "preview_audio_path": mp3_proxy,
                "cleaning_applied": False,
                "filename": mp3_filename,
                "latency": round(latency, 2)
            }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Panchanama audio preprocessing error: {e}", exc_info=True)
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
# 2.8 GET /audio/{filename} — Stream Panchanama Audio (Range & 206 Partial Content)
# ═══════════════════════════════════════════════════════════════════════════════
@router.get("/audio/{filename}")
async def stream_panchanama_audio(filename: str, request: Request):
    user = get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required to stream panchanama audio")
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
                detail="Permission Denied: Cross-station panchanama audio access is strictly forbidden."
            )

    from app.core.audio_stream_service import stream_module_audio
    local_dirs = [
        STORAGE_PANCHANAMA_DIR,
        settings.AUDIO_UPLOAD_DIR,
        TEMP_DIR,
        os.path.dirname(StorageManager.resolve_file_path(safe_filename)) if StorageManager.resolve_file_path(safe_filename) else ""
    ]
    return await stream_module_audio(
        filename=safe_filename,
        request=request,
        module="panchanama",
        local_dirs=local_dirs
    )


# ═══════════════════════════════════════════════════════════════════════════════
# 2.9 GET /{id}/audio — Stream Panchanama Audio by Record ID or Reference No
# ═══════════════════════════════════════════════════════════════════════════════
@router.get("/{id}/audio")
async def stream_panchanama_record_audio(id: str, request: Request):
    user = get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required to stream panchanama audio")
    rec_id = None
    try:
        rec_id = uuid.UUID(id)
    except Exception:
        pass

    async with AsyncSessionLocal() as session:
        if rec_id:
            res = await session.execute(select(Panchanama).where(Panchanama.id == rec_id))
        else:
            res = await session.execute(select(Panchanama).where(Panchanama.panchanama_ref_no == id))
        p = res.scalar_one_or_none()
        if not p:
            raise HTTPException(status_code=404, detail="Panchanama record not found")
        if not await verify_panchanama_station_access(user, p, session):
            raise HTTPException(status_code=403, detail="Permission Denied: Cross-station access forbidden")

        audio_candidates = []
        if p.audio_path and not str(p.audio_path).startswith("blob:"):
            audio_candidates.append(p.audio_path)
        t_url = (p.type_specific_data or {}).get("audio_url")
        if t_url and not str(t_url).startswith("blob:") and t_url not in audio_candidates:
            audio_candidates.append(t_url)
        p_url = getattr(p, "audio_url", None)
        if p_url and not str(p_url).startswith("blob:") and p_url not in audio_candidates:
            audio_candidates.append(p_url)

        from app.core.audio_stream_service import stream_module_audio
        local_dirs = [STORAGE_PANCHANAMA_DIR, settings.AUDIO_UPLOAD_DIR, TEMP_DIR]

        target_name = None
        for cand in audio_candidates:
            target_name = os.path.basename(str(cand).split("?")[0])
            break
        if not target_name:
            raise HTTPException(
                status_code=404,
                detail="No audio recording attached to this Panchanama record."
            )

        return await stream_module_audio(
            filename=target_name,
            request=request,
            module="panchanama",
            local_dirs=local_dirs
        )


# ═══════════════════════════════════════════════════════════════════════════════
# 3. POST /transcribe — Speech to Text via Gemini 3.5 Flash for Panchanama
# ═══════════════════════════════════════════════════════════════════════════════
@router.post("/transcribe")
async def transcribe_panchanama_audio(
    request: Request,
    audio_file: Optional[UploadFile] = File(None),
    file: Optional[UploadFile] = File(None),
    cleaned_audio_path: Optional[str] = Form(None),
    model_name: str = Form("gemini-3.5-flash"),
    transcription_language: str = Form("kn")
):
    user = get_current_user(request)
    if user:
        logger.info(f"Panchanama audio transcription for user: {user.get('kgidNumber') or user.get('name')}")

    target_path = None
    temp_path = None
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

    # 2. Resolve from cleaned_audio_path
    if cleaned_audio_path:
        clean_url = cleaned_audio_path.split("?")[0]
        fname = os.path.basename(clean_url)
        candidate_paths = [
            os.path.join(STORAGE_PANCHANAMA_DIR, fname),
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
    temp_input = None
    if not target_path and input_file:
        unique_id = uuid.uuid4().hex
        fname = input_file.filename or "statement.wav"
        ext = os.path.splitext(fname)[1].lower()
        temp_input = os.path.join(TEMP_DIR, f"panch_direct_{unique_id}{ext}")
        contents = await input_file.read()
        if len(contents) > 0:
            with open(temp_input, "wb") as f:
                f.write(contents)
            
            if ext == ".wav":
                target_path = temp_input
                cleaned_audio_path = f"/api/v1/panchanama/audio/{os.path.basename(temp_input)}"
            else:
                # Compulsorily convert non-WAV to 128k MP3 in TEMP_DIR
                mp3_name = f"PANCHANAMA_DIRECT_{unique_id}.mp3"
                mp3_temp = os.path.join(TEMP_DIR, mp3_name)
                ffmpeg_cmd = ["ffmpeg", "-y", "-i", temp_input, "-vn", "-ar", "44100", "-ac", "2", "-b:a", "128k", mp3_temp]
                _sp.run(ffmpeg_cmd, capture_output=True, text=True, timeout=120)
                if os.path.exists(mp3_temp) and os.path.getsize(mp3_temp) > 100:
                    target_path = mp3_temp
                    if os.path.exists(temp_input):
                        try:
                            os.remove(temp_input)
                        except Exception:
                            pass
                else:
                    target_path = temp_input
                cleaned_audio_path = f"/api/v1/panchanama/audio/{os.path.basename(target_path)}"
            should_cleanup = False

            if target_path and os.path.exists(target_path):
                # Ensure permanent local disk copy exists for immediate local playback & persistence
                try:
                    os.makedirs(STORAGE_PANCHANAMA_DIR, exist_ok=True)
                    perm_dest = os.path.join(STORAGE_PANCHANAMA_DIR, os.path.basename(target_path))
                    if not os.path.exists(perm_dest):
                        shutil.copy2(target_path, perm_dest)
                    if temp_input and os.path.exists(temp_input):
                        perm_input = os.path.join(STORAGE_PANCHANAMA_DIR, os.path.basename(temp_input))
                        if not os.path.exists(perm_input):
                            shutil.copy2(temp_input, perm_input)
                except Exception as perm_err:
                    logger.warning(f"Could not mirror local panchanama audio to permanent storage: {perm_err}")

                from app.core.audio_stream_service import upload_audio_to_gcs
                upload_audio_to_gcs(target_path, os.path.basename(target_path), subfolder="panchanama", is_temp=True)

    if not target_path or not os.path.exists(target_path):
        raise HTTPException(
            status_code=400,
            detail="No valid audio file or path provided for transcription."
        )

    from app.core.database import AsyncSessionLocal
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

    api_key = os.getenv("GEMINI_API_KEY", "")
    chosen_model = model_name or "gemini-3.5-flash"
    if not chosen_model or "gemini" not in chosen_model:
        chosen_model = "gemini-3.5-flash"

    try:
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
                try:
                    os.makedirs(STORAGE_PANCHANAMA_DIR, exist_ok=True)
                    perm_dest = os.path.join(STORAGE_PANCHANAMA_DIR, mp3_name)
                    if not os.path.exists(perm_dest):
                        shutil.copy2(mp3_temp, perm_dest)
                except Exception:
                    pass
                from app.core.audio_stream_service import upload_audio_to_gcs
                upload_audio_to_gcs(mp3_temp, mp3_name, subfolder="panchanama", is_temp=True)
            
            returned_audio_path = f"/api/v1/panchanama/audio/{mp3_name}"
            # Delete temporary uncompressed WAV to free disk space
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
            "cleaned_audio_path": returned_audio_path or f"/api/v1/panchanama/audio/{os.path.basename(target_path)}"
        }
    except Exception as e:
        logger.error(f"Panchanama transcription error: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail="Panchanama audio transcription temporarily unavailable. Please retry.")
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


# ═══════════════════════════════════════════════════════════════════════════════
# 4. POST /generate-draft — Tri-Input AI Panchanama Synthesis (Gemini 3.5 Flash)
# ═══════════════════════════════════════════════════════════════════════════════
@router.post("/generate-draft")
async def generate_draft_endpoint(request: Request, payload: GenerateDraftRequest):
    user = get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required")

    req_off = payload.officer_details or {}
    officer_name = req_off.get("name") or req_off.get("full_name") or user.get("name") or user.get("full_name") or user.get("nameKn") or ""
    officer_desig = req_off.get("designation") or req_off.get("role") or user.get("designation") or user.get("role") or user.get("designationKn") or "Sub-Inspector"
    officer_station = req_off.get("station") or user.get("station") or user.get("stationKn") or ""
    officer_kgid = req_off.get("kgid") or req_off.get("badge_number") or user.get("kgidNumber") or user.get("kgid") or ""

    officer_info = {
        "name": officer_name,
        "designation": officer_desig,
        "station": officer_station,
        "kgid": officer_kgid
    }

    try:
        draft = generate_authentic_panchanama_draft(
            fir_metadata=payload.fir_metadata or {},
            complaint_letter=payload.complaint_letter or "",
            transcript_text=payload.transcript_text,
            panchanama_type=payload.panchanama_type,
            language=payload.language,
            officer_details=officer_info
        )
        return {"status": "success", "draft": draft}
    except Exception as e:
        logger.error(f"Error generating panchanama draft: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail="Panchanama draft generation temporarily unavailable. Please retry.")


# ═══════════════════════════════════════════════════════════════════════════════
# 5. POST /extract — Unified Tri-Input AI Structured Extraction (Optional fallback)
# ═══════════════════════════════════════════════════════════════════════════════
@router.post("/extract")
async def extract_panchanama(request: Request, payload: ExtractRequest):
    user = get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required")

    try:
        result = extract_panchanama_data(
            complaint_letter=payload.complaint_letter or "",
            fir_metadata=payload.fir_metadata or {},
            final_edited_transcript=payload.final_edited_transcript,
            panchanama_type=payload.panchanama_type or "spot_panchanama"
        )
        return {"status": "success", "data": result}
    except Exception as e:
        logger.error(f"Panchanama Tri-Input extraction error: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail="Panchanama structured extraction temporarily unavailable. Please retry.")


# ═══════════════════════════════════════════════════════════════════════════════
# 5.5 POST /upload-evidence — Supporting Evidence & Media Upload
# ═══════════════════════════════════════════════════════════════════════════════
@router.post("/upload-evidence")
async def panchanama_upload_evidence_file(
    file: UploadFile = File(...),
    category: Optional[str] = Form(None),
    request: Request = None
):
    """
    Saves an evidence file to disk (/storage/media/) immediately on selection
    and returns its permanent storage URI, category, size, and SHA-256 hash.
    """
    user = get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required to upload panchanama evidence")

    from app.core.evidence_validator import read_and_validate_evidence_upload
    ef_bytes, fname, ext, detected_subfolder = await read_and_validate_evidence_upload(file)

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

        cat = category or detected_subfolder
        saved_uri = StorageManager.save_file(ef_bytes, subfolder=detected_subfolder, extension=ext)
        if not saved_uri:
            raise HTTPException(status_code=500, detail="Failed to write file to disk storage.")

        safe_name = os.path.basename(saved_uri)

        # Register file with station registry (REM-10)
        await register_media_station_file(
            session=session,
            file_identifier=safe_name,
            station_id=user_st.get("station_id")
        )

        sha256_hash = hashlib.sha256(ef_bytes).hexdigest()
        file_info = {
            "name": fname,
            "filename": fname,
            "stored_name": safe_name,
            "path": f"/api/v1/panchanama/evidence/{safe_name}",
            "file_url": f"/api/v1/panchanama/evidence/{safe_name}",
            "uri": saved_uri,
            "url": f"/api/v1/panchanama/evidence/{safe_name}",
            "category": cat,
            "type": detected_subfolder,
            "size": len(ef_bytes),
            "sha256_hash": sha256_hash,
            "sha256": sha256_hash
        }

        return {
            "status": "success",
            "file": file_info
        }


# ═══════════════════════════════════════════════════════════════════════════════
# 5.6 GET /evidence/{filename:path} — Serve Panchanama Evidence File
# ═══════════════════════════════════════════════════════════════════════════════
@router.get("/evidence/{filename:path}")
async def serve_panchanama_evidence(filename: str, request: Request):
    """
    Streams an evidence file for in-browser preview (PDF, images, audio, video)
    with token authentication, GCS streaming, and Range request support.
    """
    user = get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required to access panchanama evidence")

    from app.api.v1.media import _stream_media_core
    return await _stream_media_core(request, filename)


# ═══════════════════════════════════════════════════════════════════════════════
# 5.6 POST /generate-companion-docs — AI Sentence Formation for Notice & Oppige Patra
# ═══════════════════════════════════════════════════════════════════════════════
@router.post("/generate-companion-docs")
async def api_generate_companion_docs(request: Request, payload: Dict[str, Any]):
    """
    Synthesizes tailored legal Kannada sentences for:
    1. Police Notice to Panchas (Sec 179 BNSS) for Panch 1 and Panch 2
    2. Panch Consent Letter / Oppige Patra (KSP Form 29 / Sec 190(2) BNSS) for Panch 1 and Panch 2
    using Gemini 3.5 Flash, with instant VTU fallback.
    """
    user = get_current_user(request)
    fir_meta = payload.get("fir_metadata") or {}
    panchas = payload.get("panchas") or []
    ptype = payload.get("panchanama_type") or "spot_panchanama"
    complaint = payload.get("complaint_letter") or ""
    transcript = payload.get("transcript_text") or ""
    officer = payload.get("officer_details") or {
        "name": user.get("name") or user.get("full_name") or "",
        "designation": user.get("designation") or user.get("role") or "",
        "station": user.get("station") or ""
    }

    try:
        companion = synthesize_companion_docs(
            fir_metadata=fir_meta,
            panchas=panchas,
            panchanama_type=ptype,
            complaint_letter=complaint,
            transcript_text=transcript,
            officer_details=officer
        )
        return {"status": "success", "companion_docs": companion}
    except Exception as e:
        logger.error(f"Companion docs generation failed: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail="Failed to generate companion documents. Please retry.")


# ═══════════════════════════════════════════════════════════════════════════════
# 5.8 SEQUENTIAL REFERENCE NUMBER GENERATION PER CRIME/COMPLAINT
# ═══════════════════════════════════════════════════════════════════════════════
# 5.8 SEQUENTIAL REFERENCE NUMBER GENERATION PER CRIME/COMPLAINT
# Format: PNCH/{CRIME_NO}/{YEAR}/{SEQUENTIAL NUMBER STARTING FROM 1}
# e.g. PNCH/6/2026/1 or PNCH/5/2026/1
# ═══════════════════════════════════════════════════════════════════════════════
async def generate_panchanama_ref_no(
    session: AsyncSession,
    crime_number: str,
    crime_year: int,
    current_record_id: Optional[uuid.UUID] = None,
    station_id: Optional[uuid.UUID] = None
) -> str:
    raw_c_no = str(crime_number).strip() if crime_number else "0"
    if "/" in raw_c_no:
        parts = raw_c_no.split("/")
        clean_c_no = parts[0].strip()
        if not crime_year and len(parts) > 1 and parts[1].strip().isdigit():
            clean_c_yr = int(parts[1].strip())
        else:
            clean_c_yr = int(crime_year) if crime_year else datetime.now().year
    else:
        clean_c_no = raw_c_no
        clean_c_yr = int(crime_year) if crime_year else datetime.now().year

    prefix = f"PNCH/{clean_c_no}/{clean_c_yr}/"
    st_condition = (Panchanama.station_id == station_id) if station_id else True

    # Query all finalized panchanama records for this crime or matching this prefix in this station
    stmt = select(Panchanama.id, Panchanama.panchanama_ref_no).where(
        Panchanama.status == "finalized",
        st_condition,
        or_(
            Panchanama.panchanama_ref_no.like(f"{prefix}%"),
            and_(
                Panchanama.crime_number.in_([clean_c_no, f"{clean_c_no}/{clean_c_yr}"]),
                Panchanama.crime_year == clean_c_yr
            )
        )
    )
    res = await session.execute(stmt)
    records = res.all()

    # If current record already has an assigned reference matching prefix, preserve it
    if current_record_id:
        for rec_id, r_ref in records:
            if rec_id == current_record_id and r_ref and r_ref.startswith(prefix):
                tail = r_ref[len(prefix):].split("/")[0]
                if tail.isdigit():
                    return r_ref

    # Find maximum sequential number starting from 0 (so the first panchanama for this crime is 1)
    other_records = [r for r in records if (not current_record_id or r[0] != current_record_id)]
    max_seq = 0
    for rec_id, r_ref in other_records:
        if r_ref and r_ref.startswith(prefix):
            tail = r_ref[len(prefix):].split("/")[0]
            if tail.isdigit():
                max_seq = max(max_seq, int(tail))

    next_seq = max_seq + 1
    candidate_ref = f"{prefix}{next_seq}"

    # Collision-avoidance verification loop within station scope
    while True:
        existing_chk = await session.execute(
            select(Panchanama.id).where(
                st_condition,
                Panchanama.panchanama_ref_no == candidate_ref
            )
        )
        if not existing_chk.scalar_one_or_none():
            break
        next_seq += 1
        candidate_ref = f"{prefix}{next_seq}"

    return candidate_ref


# ═══════════════════════════════════════════════════════════════════════════════
# 6. POST /save-draft — 1-Second Debounced Auto-Save to PostgreSQL
# ═══════════════════════════════════════════════════════════════════════════════
@router.post("/save-draft")
async def save_panchanama_draft(request: Request):
    user = get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required")

    try:
        payload = await request.json()
    except Exception:
        payload = {}

    async with AsyncSessionLocal() as session:
        record_id = None
        target_id_raw = payload.get("id") or payload.get("panchanama_id") or payload.get("panchanamaId")
        if target_id_raw:
            try:
                record_id = uuid.UUID(str(target_id_raw))
            except Exception:
                record_id = None

        panchanama = None
        if record_id:
            res = await session.execute(select(Panchanama).where(Panchanama.id == record_id))
            panchanama = res.scalar_one_or_none()

        p_ref = payload.get("panchanama_ref_no") or payload.get("panchanamaRefNo")
        if not panchanama and p_ref:
            res = await session.execute(select(Panchanama).where(Panchanama.panchanama_ref_no == p_ref))
            panchanama = res.scalar_one_or_none()

        case_ref = payload.get("case_ref_no") or payload.get("caseRefNo")
        if not panchanama and case_ref:
            res = await session.execute(
                select(Panchanama).where(
                    (Panchanama.case_ref_no == case_ref) &
                    (Panchanama.status == "draft")
                ).order_by(desc(Panchanama.updated_at))
            )
            panchanama = res.scalars().first()

        if panchanama:
            # REM-03: Statutory Finalization Immutability
            if (panchanama.status or "").strip().lower() == "finalized":
                raise HTTPException(
                    status_code=400,
                    detail="Statutory Prohibition: Finalized panchanama records are legally immutable under BNSS §105/185 and cannot be modified or demoted to draft."
                )

            # Cross-station access check
            if not await verify_panchanama_station_access(user, panchanama, session):
                raise HTTPException(
                    status_code=403,
                    detail="Permission Denied: Cross-station panchanama modification is forbidden."
                )

        if not panchanama:
            panchanama = Panchanama(id=uuid.uuid4())
            session.add(panchanama)

        # Parse inspection date safely
        parsed_date = date.today()
        raw_date = payload.get("inspection_date")
        if raw_date:
            try:
                raw_str = str(raw_date).strip()
                if "/" in raw_str:
                    parts = raw_str.split("/")
                    parsed_date = date(int(parts[2]), int(parts[1]), int(parts[0]))
                elif "-" in raw_str:
                    parts = raw_str.split("-")
                    if len(parts[0]) == 4:
                        parsed_date = date(int(parts[0]), int(parts[1]), int(parts[2]))
                    else:
                        parsed_date = date(int(parts[2]), int(parts[1]), int(parts[0]))
            except Exception:
                parsed_date = date.today()

        # Parse timing
        def parse_simple_time(time_str):
            if not time_str:
                return None
            try:
                raw = str(time_str).strip().upper()
                raw = re.sub(r'(\d+:\d+)\s*(AM|PM)', r'\1 \2', raw)
                raw = re.sub(r'(\d+)[\.:](\d+)', r'\1:\2', raw)
                m = re.search(r'(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?', raw)
                if m:
                    h, mn, period = int(m.group(1)), int(m.group(2)), m.group(3)
                    if period == 'PM' and h < 12:
                        h += 12
                    elif period == 'AM' and h == 12:
                        h = 0
                    return dt_time(h, mn)
            except Exception:
                pass
            return None

        start_dt_time = parse_simple_time(payload.get("start_time")) or dt_time(10, 0)
        end_dt_time = parse_simple_time(payload.get("end_time"))

        # Crime year safe conversion
        raw_yr = payload.get("crime_year")
        clean_yr = datetime.now().year
        if raw_yr:
            try:
                clean_yr = int(raw_yr)
            except Exception:
                clean_yr = datetime.now().year

        # Docket fields
        inc_case_ref = payload.get("case_ref_no") or payload.get("caseRefNo")
        if inc_case_ref and str(inc_case_ref).strip():
            panchanama.case_ref_no = str(inc_case_ref).strip()

        inc_crime = payload.get("crime_number")
        if inc_crime and str(inc_crime).strip() and str(inc_crime).strip() != "Draft":
            panchanama.crime_number = str(inc_crime).strip()
        elif not panchanama.crime_number:
            panchanama.crime_number = "Draft"

        if clean_yr:
            panchanama.crime_year = clean_yr

        inc_ps = payload.get("police_station_name")
        if inc_ps and str(inc_ps).strip() and str(inc_ps).strip() != "Police Station":
            panchanama.police_station_name = str(inc_ps).strip()
        elif not panchanama.police_station_name:
            panchanama.police_station_name = (
                (user.get("station") if user else None)
                or (user.get("stationKn") if user else None)
                or "Police Station"
            )

        inc_sec = payload.get("sections_of_law")
        if inc_sec and str(inc_sec).strip() and str(inc_sec).strip() != "Under Investigation":
            panchanama.sections_of_law = str(inc_sec).strip()
        elif not panchanama.sections_of_law:
            panchanama.sections_of_law = "Under Investigation"

        inc_type = payload.get("panchanama_type")
        if inc_type and str(inc_type).strip():
            panchanama.panchanama_type = str(inc_type).strip()
        elif not panchanama.panchanama_type:
            panchanama.panchanama_type = "spot_panchanama"
        
        # Timing & Location
        if parsed_date:
            panchanama.inspection_date = parsed_date
        elif not panchanama.inspection_date:
            panchanama.inspection_date = date.today()

        if start_dt_time:
            panchanama.start_time = start_dt_time
        elif not panchanama.start_time:
            panchanama.start_time = dt_time(10, 0)

        if end_dt_time:
            panchanama.end_time = end_dt_time

        # IO Kannada details
        raw_io_name = payload.get("io_name")
        if raw_io_name is not None and str(raw_io_name).strip():
            panchanama.io_name = str(raw_io_name).strip()
        elif not panchanama.io_name:
            u_name = user.get("name") or user.get("full_name") or user.get("nameKn") or ""
            panchanama.io_name = transliterate_officer_name_kn(u_name)

        raw_io_desig = payload.get("io_designation")
        if raw_io_desig is not None and str(raw_io_desig).strip():
            panchanama.io_designation = str(raw_io_desig).strip()
        elif not panchanama.io_designation:
            u_desig = user.get("designation") or user.get("role") or ""
            panchanama.io_designation = transliterate_officer_designation_kn(u_desig)

        # Complainant & Source Context
        inc_comp = payload.get("complainant_name")
        if inc_comp and str(inc_comp).strip():
            panchanama.complainant_name = str(inc_comp).strip()

        inc_letter = payload.get("complaint_letter_text")
        if inc_letter and str(inc_letter).strip():
            panchanama.complaint_letter_text = str(inc_letter).strip()

        # Workstation Live Content (Safely preserve existing if incoming is blank or omitted)
        raw_tr = payload.get("raw_transcript_text") or payload.get("rawTranscriptText")
        if raw_tr and str(raw_tr).strip():
            panchanama.raw_transcript_text = str(raw_tr).replace("**", "").replace("*", "").strip()

        b1 = payload.get("body_paragraph_1") or payload.get("summary_narrative")
        if b1 and str(b1).strip():
            panchanama.body_paragraph_1 = str(b1).replace("**", "").replace("*", "").strip()

        b2 = payload.get("body_paragraph_2") or payload.get("spot_observation")
        if b2 and str(b2).strip():
            panchanama.body_paragraph_2 = str(b2).replace("**", "").replace("*", "").strip()

        conc = payload.get("concluding_paragraph") or payload.get("concluding_statement")
        if conc and str(conc).strip():
            panchanama.concluding_paragraph = str(conc).replace("**", "").replace("*", "").strip()

        # Type-specific dictionary: Deep merge without losing existing keys
        # Type-specific dictionary: Deep merge without losing existing keys
        t_data = dict(panchanama.type_specific_data or {})
        inc_t_data = payload.get("type_specific_data") or {}
        if isinstance(inc_t_data, dict):
            for k, v in inc_t_data.items():
                if v is not None and v != "" and v != {} and v != []:
                    # Never persist client ephemeral blob: URLs into type_specific_data
                    if k == "audio_url" and isinstance(v, str) and v.startswith("blob:"):
                        continue
                    t_data[k] = v
        # Boundaries extraction & persistence
        raw_b = payload.get("boundaries") or payload.get("boundaries_data") or t_data.get("boundaries") or {}
        if not isinstance(raw_b, dict):
            raw_b = {}
        if not raw_b.get("east") or not raw_b.get("west") or not raw_b.get("north") or not raw_b.get("south"):
            b2_text = panchanama.body_paragraph_2 or payload.get("body_paragraph_2") or ""
            ext_b = parse_boundaries_from_kannada_text(b2_text)
            for k in ["east", "west", "north", "south"]:
                if not raw_b.get(k) and ext_b.get(k):
                    raw_b[k] = ext_b[k]
        t_data["boundaries"] = raw_b

        if payload.get("seized_articles"):
            t_data["seized_articles"] = payload.get("seized_articles")
        if payload.get("end_time") and str(payload.get("end_time")).strip():
            t_data["end_time"] = str(payload.get("end_time")).strip()

        # Audio persistence handling
        clean_audio = payload.get("audio_path") or payload.get("cleaned_audio_path") or payload.get("audio_url")
        if clean_audio and isinstance(clean_audio, str) and not clean_audio.startswith("blob:"):
            panchanama.audio_path = clean_audio
            t_data["audio_url"] = clean_audio
        elif t_data.get("audio_url") and isinstance(t_data["audio_url"], str) and not t_data["audio_url"].startswith("blob:"):
            panchanama.audio_path = t_data["audio_url"]
        elif panchanama.audio_path and not str(panchanama.audio_path).startswith("blob:"):
            t_data["audio_url"] = panchanama.audio_path
        elif t_data.get("audio_url") and str(t_data["audio_url"]).startswith("blob:"):
            t_data.pop("audio_url", None)

        if panchanama.audio_path and not str(panchanama.audio_path).startswith("blob:"):
            from app.core.audio_stream_service import upload_audio_to_gcs
            clean_ap_name = os.path.basename(str(panchanama.audio_path).split("?")[0])
            for chk_d in [STORAGE_PANCHANAMA_DIR, TEMP_DIR]:
                chk_f = os.path.join(chk_d, clean_ap_name)
                if os.path.exists(chk_f):
                    perm_target = os.path.join(STORAGE_PANCHANAMA_DIR, clean_ap_name)
                    if chk_f != perm_target and not os.path.exists(perm_target):
                        try:
                            os.makedirs(STORAGE_PANCHANAMA_DIR, exist_ok=True)
                            shutil.copy2(chk_f, perm_target)
                        except Exception:
                            pass
                    upload_audio_to_gcs(chk_f, clean_ap_name, subfolder="panchanama", is_temp=False)
                    break

            st_id = user.get("station_id") or user.get("stationId") if user else None
            st_code = user.get("stationCode") or user.get("station_code") if user else None
            u_id = user.get("id") or user.get("user_id") or user.get("userId") if user else None
            await register_media_station_file(
                file_identifier=os.path.basename(panchanama.audio_path),
                session=session,
                station_id=st_id,
                station_code=st_code,
                uploader_id=u_id,
                case_ref_no=panchanama.case_ref_no
            )

        panchanama.type_specific_data = t_data

        if payload.get("draft_step") or payload.get("draftStep"):
            panchanama.draft_step = payload.get("draft_step") or payload.get("draftStep")
        elif not panchanama.draft_step:
            panchanama.draft_step = 1

        if payload.get("letter_language"):
            panchanama.letter_language = payload.get("letter_language")

        if payload.get("status"):
            panchanama.status = payload.get("status")

        # Media & Supporting Evidence (Matches complaint module)
        if payload.get("supporting_documents") is not None:
            panchanama.supporting_documents = payload.get("supporting_documents")
        elif payload.get("files") is not None:
            panchanama.supporting_documents = payload.get("files")

        if payload.get("audio_path") is not None:
            raw_ap = payload.get("audio_path")
            if raw_ap and not str(raw_ap).startswith("blob:"):
                panchanama.audio_path = raw_ap

        # Companion Panch Documents (Notice Sec 179 BNSS & Oppige Patra Form 29)
        if payload.get("companion_docs") is not None:
            c_docs = dict(panchanama.companion_docs or {})
            inc_cdocs = payload.get("companion_docs")
            if isinstance(inc_cdocs, dict):
                c_docs.update(inc_cdocs)
            panchanama.companion_docs = c_docs

        # Official sequential reference number is allocated ONLY upon final registration in Step 6
        if panchanama.status != "finalized":
            panchanama.panchanama_ref_no = None

        if not panchanama.station_id and user.get("stationCode"):
            st_res = await session.execute(
                select(PoliceStation).where(
                    (PoliceStation.station_code == user["stationCode"]) |
                    (PoliceStation.station_code.startswith(user["stationCode"]))
                )
            )
            st_obj = st_res.scalars().first()
            if st_obj:
                panchanama.station_id = st_obj.station_id

        if not panchanama.io_id:
            try:
                panchanama.io_id = await resolve_receiving_officer_id(session, user, payload)
            except Exception:
                pass

        # Update Panchas
        panchas_payload = payload.get("panchas")
        if panchas_payload is not None and isinstance(panchas_payload, list):
            valid_panchas = [
                p for p in panchas_payload
                if isinstance(p, dict) and (p.get("full_name") or "").strip()
            ]
            if valid_panchas:
                existing_p = await session.execute(select(PanchanamaPanch).where(PanchanamaPanch.panchanama_id == panchanama.id))
                for old_p in existing_p.scalars().all():
                    await session.delete(old_p)
                
                for idx, p in enumerate(valid_panchas):
                    fname = (p.get("full_name") or "").strip()
                    clean_age = 25
                    raw_age = p.get("age")
                    if raw_age is not None and str(raw_age).strip() != "":
                        try:
                            clean_age = int(str(raw_age).strip())
                        except Exception:
                            clean_age = 25
                    clean_addr = (p.get("address") or "").strip() or "Belagavi"

                    new_panch = PanchanamaPanch(
                        id=uuid.uuid4(),
                        panchanama_id=panchanama.id,
                        panch_order=p.get("panch_order") or (idx + 1),
                        full_name=fname,
                        father_name=p.get("father_name") or "",
                        age=clean_age,
                        caste=p.get("caste") or "",
                        occupation=p.get("occupation") or "",
                        address=clean_addr,
                        mobile_number=p.get("mobile_number") or ""
                    )
                    session.add(new_panch)

        await session.commit()
        await session.refresh(panchanama)

        return {
            "status": "success",
            "id": str(panchanama.id),
            "panchanama_id": str(panchanama.id),
            "panchanama_ref_no": panchanama.panchanama_ref_no,
            "draft_step": panchanama.draft_step,
            "message": "Panchanama draft auto-saved successfully"
        }


# ═══════════════════════════════════════════════════════════════════════════════
# 6.5 GET /registry — List all Panchanama records with stats, search & filtering
# ═══════════════════════════════════════════════════════════════════════════════
@router.get("/registry")
async def get_panchanama_registry(
    request: Request,
    page: int = 1,
    limit: int = 100,
    offset: int = 0,
    search: Optional[str] = None,
    panchanama_type: Optional[str] = None,
    status: Optional[str] = None
):
    user = get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required")

    effective_offset = offset if offset > 0 else max(0, (page - 1) * limit)
    effective_page = page if page > 1 or offset == 0 else (offset // limit) + 1

    async with AsyncSessionLocal() as session:
        # Resolve station context for strictly isolated tenancy
        st_ctx = await resolve_user_station_context(user, session)
        if not st_ctx.get("is_unscoped") and not st_ctx.get("station_ids") and not st_ctx.get("station_codes"):
            return {
                "records": [],
                "total": 0,
                "page": effective_page,
                "limit": limit,
                "stats": {
                    "total": 0,
                    "spot_panchanama": 0,
                    "seizure_search": 0,
                    "draft": 0,
                    "finalized": 0
                }
            }

        # Base query with eager loading for panchas
        query = select(Panchanama).options(selectinload(Panchanama.panchas)).order_by(desc(Panchanama.updated_at))

        st_filter = build_station_query_filter(
            Panchanama.station_id,
            Panchanama.police_station_name,
            Panchanama.panchanama_ref_no,
            st_ctx
        )
        if st_filter is False:
            return {
                "records": [],
                "total": 0,
                "page": effective_page,
                "limit": limit,
                "stats": {"total": 0, "spot_panchanama": 0, "seizure_search": 0, "draft": 0, "finalized": 0}
            }
        elif st_filter is not None:
            query = query.where(st_filter)

        # Apply search filter
        if search and search.strip():
            s_term = f"%{search.strip().lower()}%"
            query = query.where(
                or_(
                    func.lower(Panchanama.crime_number).like(s_term),
                    func.lower(Panchanama.panchanama_ref_no).like(s_term),
                    func.lower(Panchanama.case_ref_no).like(s_term),
                    func.lower(Panchanama.complainant_name).like(s_term),
                    func.lower(Panchanama.io_name).like(s_term),
                    func.lower(Panchanama.police_station_name).like(s_term)
                )
            )

        # Apply type filter
        if panchanama_type and panchanama_type != "all":
            query = query.where(Panchanama.panchanama_type == panchanama_type)

        # Apply status filter
        if status and status != "all":
            query = query.where(Panchanama.status == status)

        # Execute
        res = await session.execute(query.offset(effective_offset).limit(limit))
        records = res.scalars().all()

        # Compute counts/stats strictly scoped to current station
        stats_query = select(
            func.count(Panchanama.id),
            func.count().filter(Panchanama.panchanama_type == "spot_panchanama"),
            func.count().filter(or_(
                Panchanama.panchanama_type == "seizure_panchanama",
                Panchanama.panchanama_type == "search_raid_panchanama",
                Panchanama.panchanama_type == "digital_panchanama"
            )),
            func.count().filter(Panchanama.status == "draft"),
            func.count().filter(Panchanama.status == "finalized")
        )
        if st_filter is not None and st_filter is not False:
            stats_query = stats_query.where(st_filter)
        stats_res = await session.execute(stats_query)
        tot, spot_c, seiz_c, draft_c, fin_c = stats_res.first()

        items = []
        for r in records:
            panchas_names = [p.full_name for p in (r.panchas or []) if p.full_name]
            items.append({
                "id": str(r.id),
                "panchanama_ref_no": r.panchanama_ref_no or f"PNCH-{r.crime_number}/{r.crime_year}",
                "case_ref_no": r.case_ref_no,
                "crime_number": r.crime_number,
                "crime_year": r.crime_year,
                "police_station_name": r.police_station_name,
                "sections_of_law": r.sections_of_law,
                "panchanama_type": r.panchanama_type,
                "inspection_date": r.inspection_date.strftime("%d-%m-%Y") if r.inspection_date else "",
                "start_time": r.start_time.strftime("%I:%M %p") if r.start_time else "",
                "end_time": r.end_time.strftime("%I:%M %p") if r.end_time else ((r.type_specific_data or {}).get("end_time") or ""),
                "complainant_name": r.complainant_name,
                "io_name": r.io_name,
                "io_designation": r.io_designation,
                "panchas_names": panchas_names,
                "panchas_count": len(panchas_names),
                "status": r.status or "draft",
                "draft_step": r.draft_step or 1,
                "created_at": r.created_at.isoformat() if r.created_at else None,
                "updated_at": r.updated_at.isoformat() if r.updated_at else None,
            })

        return {
            "status": "success",
            "total": tot or 0,
            "page": effective_page,
            "limit": limit,
            "stats": {
                "total": tot or 0,
                "spot": spot_c or 0,
                "seizure_recovery": seiz_c or 0,
                "draft": draft_c or 0,
                "finalized": fin_c or 0
            },
            "items": items,
            "records": items
        }


# ═══════════════════════════════════════════════════════════════════════════════
# 7. POST /finalize — Allocate Official Sequential Reference & Mark Finalized
# ═══════════════════════════════════════════════════════════════════════════════
@router.post("/finalize")
async def finalize_panchanama(request: Request, payload: Dict[str, Any]):
    user = get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required")

    panchanama_id_str = payload.get("id")
    if not panchanama_id_str:
        raise HTTPException(status_code=400, detail="Missing ID")

    try:
        rec_id = uuid.UUID(panchanama_id_str)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid ID")

    async with AsyncSessionLocal() as session:
        res = await session.execute(select(Panchanama).where(Panchanama.id == rec_id))
        p = res.scalar_one_or_none()
        if not p:
            raise HTTPException(status_code=404, detail="Panchanama record not found")

        # Verify station scoping
        if not await verify_panchanama_station_access(user, p, session):
            raise HTTPException(status_code=403, detail="Permission Denied: Cross-station panchanama finalization is forbidden.")

        # Idempotent check
        if (p.status or "").strip().lower() == "finalized" and p.panchanama_ref_no:
            return {
                "status": "success",
                "message": "Panchanama already finalized",
                "panchanama_ref_no": p.panchanama_ref_no,
                "id": str(p.id)
            }

        # Resolve station code
        st_code = None
        if p.station_id:
            st_res = await session.execute(select(PoliceStation).where(PoliceStation.station_id == p.station_id))
            st_obj = st_res.scalar_one_or_none()
            if st_obj and st_obj.station_code:
                st_code = st_obj.station_code
        if not st_code and user:
            st_code = user.get("stationCode") or user.get("station_code")

        raw_c_no = str(p.crime_number).strip() if p.crime_number else "0"
        clean_c_no = raw_c_no.split("/")[0].strip() if "/" in raw_c_no else raw_c_no
        clean_c_yr = int(p.crime_year) if p.crime_year else datetime.now().year

        # Promote audio from TEMP_DIR to STORAGE_PANCHANAMA_DIR and sync to GCS permanent
        raw_audio = p.audio_path or (p.type_specific_data or {}).get("audio_url")
        if raw_audio and not str(raw_audio).startswith("blob:"):
            clean_name = os.path.basename(str(raw_audio).split("?")[0])
            base_no_ext, ext = os.path.splitext(clean_name)
            mp3_name = f"{base_no_ext}.mp3" if ext.lower() == ".wav" else clean_name
            temp_mp3 = os.path.join(TEMP_DIR, mp3_name)
            temp_wav = os.path.join(TEMP_DIR, clean_name)
            perm_mp3 = os.path.join(STORAGE_PANCHANAMA_DIR, mp3_name)

            # Check if source exists under alias if temp_mp3 doesn't exist
            if not os.path.exists(temp_mp3) and not os.path.exists(perm_mp3):
                uid_m = re.search(r'[0-9a-fA-F]{16,36}', clean_name)
                if uid_m:
                    uid_str = uid_m.group(0).lower()
                    for pfx in ["panch_direct_", "PANCHANAMA_DIRECT_", "PANCHANAMA_ORIGINAL_", "PANCHANAMA_ENHANCED_"]:
                        for e_chk in [".mp3", ".wav"]:
                            alt_f = os.path.join(TEMP_DIR, f"{pfx}{uid_str}{e_chk}")
                            if os.path.exists(alt_f):
                                temp_mp3 = alt_f
                                break
                        if os.path.exists(temp_mp3):
                            break

            from app.core.audio_stream_service import upload_audio_to_gcs
            if os.path.exists(temp_mp3):
                if temp_mp3 != perm_mp3:
                    shutil.copy2(temp_mp3, perm_mp3)
                p.audio_path = f"/api/v1/panchanama/audio/{mp3_name}"
                upload_audio_to_gcs(perm_mp3, mp3_name, subfolder="panchanama", is_temp=False)
                if temp_mp3 != perm_mp3 and os.path.exists(perm_mp3) and os.path.getsize(perm_mp3) > 100:
                    try:
                        os.remove(temp_mp3)
                    except Exception:
                        pass
            elif os.path.exists(temp_wav) and not os.path.exists(perm_mp3):
                ffmpeg_cmd = ["ffmpeg", "-y", "-i", temp_wav, "-vn", "-ar", "44100", "-ac", "2", "-b:a", "128k", perm_mp3]
                _sp.run(ffmpeg_cmd, capture_output=True, text=True, timeout=120)
                p.audio_path = f"/api/v1/panchanama/audio/{mp3_name}"
                if os.path.exists(perm_mp3):
                    upload_audio_to_gcs(perm_mp3, mp3_name, subfolder="panchanama", is_temp=False)
            elif os.path.exists(perm_mp3):
                p.audio_path = f"/api/v1/panchanama/audio/{mp3_name}"
                upload_audio_to_gcs(perm_mp3, mp3_name, subfolder="panchanama", is_temp=False)

            if p.audio_path:
                t_data = dict(p.type_specific_data or {})
                t_data["audio_url"] = p.audio_path
                p.type_specific_data = t_data
                if user:
                    st_id = user.get("station_id") or user.get("stationId")
                    st_code = user.get("stationCode") or user.get("station_code")
                    u_id = user.get("id") or user.get("user_id") or user.get("userId")
                    await register_media_station_file(
                        file_identifier=mp3_name,
                        session=session,
                        station_id=st_id,
                        station_code=st_code,
                        uploader_id=u_id,
                        case_ref_no=p.case_ref_no
                    )

            if os.path.exists(temp_wav) and temp_wav != perm_mp3:
                try:
                    os.remove(temp_wav)
                except Exception:
                    pass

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
                        "Non-PostgreSQL dialect '%s' encountered during panchanama finalization in production",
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
                "Failed to identify database dialect for panchanama concurrency lock: %s",
                dialect_err,
                exc_info=True
            )
            await session.rollback()
            raise HTTPException(
                status_code=500,
                detail="Database configuration error: unable to establish secure transaction context."
            )

        lock_station_key = str(p.station_id or p.police_station_name or "global")
        lock_identifier = f"panchanama_finalization:{lock_station_key}:{clean_c_no}:{clean_c_yr}"

        ref_no = None
        max_attempts = 5
        for attempt in range(max_attempts):
            if is_postgres:
                try:
                    await session.execute(
                        text("SELECT pg_advisory_xact_lock(hashtext(:lock_id))"),
                        {"lock_id": lock_identifier}
                    )
                except Exception as lock_err:
                    logger.error(
                        "Failed to acquire PostgreSQL advisory transaction lock for panchanama finalization: %s",
                        lock_err,
                        extra={"panchanama_id": str(rec_id), "lock_identifier": lock_identifier, "attempt": attempt},
                        exc_info=True
                    )
                    await session.rollback()
                    raise HTTPException(
                        status_code=500,
                        detail="Unable to secure lock for panchanama finalization. Please retry."
                    )

            # Allocate official sequential reference number: PNCH/{CRIME_NO}/{YEAR}/{SEQUENTIAL NUMBER}
            expected_prefix = f"PNCH/{clean_c_no}/{clean_c_yr}/"
            if not p.panchanama_ref_no or not p.panchanama_ref_no.startswith(expected_prefix):
                candidate_ref = await generate_panchanama_ref_no(
                    session,
                    clean_c_no,
                    clean_c_yr,
                    current_record_id=p.id,
                    station_id=p.station_id
                )
            else:
                candidate_ref = p.panchanama_ref_no

            ref_no = candidate_ref
            p.panchanama_ref_no = ref_no
            p.status = "finalized"
            p.draft_step = 7
            p.updated_at = now_ist_naive()

            try:
                await session.commit()
                await session.refresh(p)
                break
            except IntegrityError:
                await session.rollback()
                p.panchanama_ref_no = None
                p.status = "draft"
                p.draft_step = 6
                if attempt == max_attempts - 1:
                    logger.error(
                        "Panchanama finalization failed after max retries due to reference collision",
                        extra={"panchanama_id": str(rec_id), "ref_no": ref_no}
                    )
                    raise HTTPException(
                        status_code=409,
                        detail="Concurrent conflict: reference number collision after maximum retry attempts. Please retry finalization."
                    )
                await asyncio.sleep(0.05 * (2 ** attempt))

        # Retrieve rich summary information
        officer_name = p.io_name or user.get("fullName") or user.get("name") or "NIRANJAN"
        officer_desig = p.io_designation or user.get("designation") or "Sub-Inspector"
        officer_kgid = user.get("kgidNumber") or user.get("kgid") or "KGID-1000002"
        station_name = p.police_station_name or user.get("station") or "APMC"

        return {
            "status": "success",
            "message": "Panchanama officially registered and finalized",
            "panchanama_ref_no": p.panchanama_ref_no,
            "id": str(p.id),
            "station_name": station_name,
            "officer_name": officer_name,
            "officer_designation": officer_desig,
            "officer_kgid": officer_kgid,
            "registered_at": p.updated_at.isoformat() if p.updated_at else now_ist_naive().isoformat()
        }


# ─── Dynamic Name Extraction Helpers ──────────────────────────────────────────
def extract_panch_name_from_consent(text: str) -> Optional[str]:
    if not text:
        return None
    import re
    clean = str(text).strip()
    m_kn = re.match(
        r"^(?:ನಾನು|ನನ್ನ ಹೆಸರು)\s+(?:ಶ್ರೀ|ಶ್ರೀಮತಿ|ಕುಮಾರಿ|Mr\.|Mrs\.|Ms\.)?\s*([^,:\n]+?)(?:,|\s+ವಯಸ್ಸು|\s+ಆದ|\s+ಜಾತಿ|\s+ಉದ್ಯೋಗ|\s+ಸಾಕಿನ್|\s+ತಮಗೆ|\s+ಎಂಬ|\.|$|\n)",
        clean,
        re.IGNORECASE
    )
    if m_kn and m_kn.group(1).strip():
        val = m_kn.group(1).strip()
        if not any(kw in val for kw in ["ಪಂಚರಾದ", "ಮೇಲೆ ತಿಳಿಸಿದ", "ಪಂಚಾಯ್ತುದಾರ", "ಫಿರ್ಯಾದಿ", "ದೂರುದಾರ"]):
            return val
    m_en = re.match(
        r"^I,?\s+(?:Mr\.|Mrs\.|Ms\.)?\s*([^,:\n]+?)(?:,|\s+age|\s+residing|\s+s/o|\s+d/o|\s+w/o|\.|$|\n)",
        clean,
        re.IGNORECASE
    )
    if m_en and m_en.group(1).strip():
        return m_en.group(1).strip()
    return None

def extract_panch_name_from_notice(text: str) -> Optional[str]:
    if not text:
        return None
    import re
    clean = str(text).strip()
    m_addr = re.search(r"(?:ಇವರಿಗೆ|ರಿಗೆ)[,:]?\s*\n+([^\n,]+)", clean)
    if m_addr and m_addr.group(1).strip():
        val = m_addr.group(1).strip()
        if not any(kw in val for kw in ["ಶ್ರೀ", "ಫಿರ್ಯಾದುದಾರ", "ಫಿರ್ಯಾದಿ", "ಈ ಮೂಲಕ", "ದೂರುದಾರ"]):
            return val
    return None

# ═══════════════════════════════════════════════════════════════════════════════
# 7.1 GET & POST /pdf/notice — Police Notice to Panch (Sec 179 BNSS) PDF Stream
# ═══════════════════════════════════════════════════════════════════════════════
@router.get("/pdf/notice/{id}/{panch_order}")
@router.get("/pdf/{id}/notice/{panch_order}")
@router.get("/{id}/notice/{panch_order}/pdf")
async def stream_panch_notice_pdf(id: str, panch_order: int, request: Request):
    """
    Renders the official Police Notice to Panch (Sec 179 BNSS) PDF for Panch 1 or 2 on the fly.
    """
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
            res = await session.execute(select(Panchanama).where(Panchanama.id == rec_id))
        else:
            res = await session.execute(select(Panchanama).where(Panchanama.panchanama_ref_no == id))
        p = res.scalar_one_or_none()
        if not p:
            raise HTTPException(status_code=404, detail="Panchanama record not found")

        # Station tenancy authorization check (BUG-02)
        if not await verify_panchanama_station_access(user, p, session):
            raise HTTPException(status_code=403, detail="Permission Denied: Cross-station access forbidden")

        p_res = await session.execute(
            select(PanchanamaPanch).where(PanchanamaPanch.panchanama_id == p.id).order_by(PanchanamaPanch.panch_order)
        )
        panchas = p_res.scalars().all()
        p1 = next((pan for pan in panchas if pan.panch_order == 1), (panchas[0] if len(panchas) > 0 else None))
        p2 = next((pan for pan in panchas if pan.panch_order == 2), (panchas[1] if len(panchas) > 1 else None))

        c_docs = p.companion_docs or {}
        n_text = c_docs.get(f"notice_text_p{panch_order}") or c_docs.get("notice_text_p1") or ""

        # Panch full name resolution: DB record (p1/p2) is the canonical ground truth
        p1_consent = c_docs.get("consent_text_p1", "")
        p2_consent = c_docs.get("consent_text_p2", "")

        p1_name = (p1.full_name.strip() if p1 and p1.full_name and p1.full_name.strip() and p1.full_name.strip() != "—" else None)
        p2_name = (p2.full_name.strip() if p2 and p2.full_name and p2.full_name.strip() and p2.full_name.strip() != "—" else None)

        dynamic_p1_name = p1_name or extract_panch_name_from_consent(p1_consent) or "ಪಂಚರು #೧"
        dynamic_p2_name = p2_name or extract_panch_name_from_consent(p2_consent) or "ಪಂಚರು #೨"
        target_dynamic_name = dynamic_p2_name if int(panch_order) == 2 else dynamic_p1_name

        pdf_payload = {
            "type": "panch_notice",
            "data": {
                "police_station": p.police_station_name,
                "station_area": p.police_station_name,
                "crime_number": p.crime_number,
                "crime_year": p.crime_year,
                "sections_of_law": p.sections_of_law,
                "complainant_name": p.complainant_name or "—",
                "complainant_age": (p.type_specific_data or {}).get("complainant_age", "—"),
                "complainant_address": (p.type_specific_data or {}).get("complainant_address", "—"),
                "notice_date": c_docs.get("notice_date") or (p.inspection_date.strftime("%d-%m-%Y") if p.inspection_date else ""),
                "target_panch": int(panch_order),
                "dynamic_panch_name": target_dynamic_name,
                "panch_name": target_dynamic_name,
                "panch_1": {
                    "name": dynamic_p1_name,
                    "full_name": dynamic_p1_name,
                    "age": p1.age if p1 else "—",
                    "caste": p1.caste if p1 else "—",
                    "occupation": p1.occupation if p1 else "—",
                    "address": p1.address if p1 else "—"
                } if p1 else None,
                "panch_2": {
                    "name": dynamic_p2_name,
                    "full_name": dynamic_p2_name,
                    "age": p2.age if p2 else "—",
                    "caste": p2.caste if p2 else "—",
                    "occupation": p2.occupation if p2 else "—",
                    "address": p2.address if p2 else "—"
                } if p2 else None,
                "notice_text": n_text,
                "notice_title": c_docs.get("notice_title") or "-: ಪೊಲೀಸ್ ನೋಟೀಸ್ :-",
                "io_name": p.io_name or "",
                "io_designation": p.io_designation or ""
            }
        }

        target_pdf_url = get_pdf_endpoint()
        try:
            async with httpx.AsyncClient(timeout=60.0) as client:
                resp = await client.post(target_pdf_url, json=pdf_payload, headers={"X-Internal-Key": settings.PDF_INTERNAL_KEY})
                if resp.status_code != 200:
                    logger.error(f"PDF service returned error: {resp.status_code} - {resp.text}")
                    raise HTTPException(status_code=502, detail="PDF rendering microservice temporarily unavailable. Please retry.")

                import io
                return StreamingResponse(
                    io.BytesIO(resp.content),
                    media_type="application/pdf",
                    headers={
                        "Content-Disposition": f"inline; filename=notice_panch_{panch_order}.pdf",
                        "Content-Type": "application/pdf",
                        "Cache-Control": "private, no-cache, no-store, must-revalidate",
                        "Pragma": "no-cache"
                    }
                )
        except httpx.RequestError as e:
            logger.error(f"Failed to connect to PDF microservice: {e}")
            raise HTTPException(status_code=503, detail="PDF microservice unreachable")


@router.post("/pdf/preview-notice")
async def preview_panch_notice_pdf(request: Request, payload: Dict[str, Any]):
    """Previews Panch Notice PDF from raw form payload."""
    user = get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required")

    pdf_payload = {
        "type": "panch_notice",
        "data": payload
    }
    target_pdf_url = get_pdf_endpoint()
    try:
        async with httpx.AsyncClient(timeout=60.0) as client:
            resp = await client.post(target_pdf_url, json=pdf_payload, headers={"X-Internal-Key": settings.PDF_INTERNAL_KEY})
            if resp.status_code != 200:
                logger.error(f"PDF service returned error: {resp.status_code} - {resp.text}")
                raise HTTPException(status_code=502, detail="PDF rendering microservice temporarily unavailable. Please retry.")

            import io
            return StreamingResponse(
                io.BytesIO(resp.content),
                media_type="application/pdf",
                headers={"Content-Disposition": "inline; filename=preview_notice.pdf"}
            )
    except httpx.RequestError as e:
        logger.error(f"Failed to connect to PDF microservice: {e}")
        raise HTTPException(status_code=503, detail="PDF microservice unreachable")


# ═══════════════════════════════════════════════════════════════════════════════
# 7.2 GET & POST /pdf/consent — Panch Consent Letter (KSP Form 29) PDF Stream
# ═══════════════════════════════════════════════════════════════════════════════
@router.get("/pdf/consent/{id}/{panch_order}")
@router.get("/pdf/{id}/consent/{panch_order}")
@router.get("/{id}/consent/{panch_order}/pdf")
async def stream_panch_consent_pdf(id: str, panch_order: int, request: Request):
    """
    Renders the official Panch Consent Letter / Oppige Patra (KSP Form 29 / Sec 190(2) BNSS) PDF on the fly.
    """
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
            res = await session.execute(select(Panchanama).where(Panchanama.id == rec_id))
        else:
            res = await session.execute(select(Panchanama).where(Panchanama.panchanama_ref_no == id))
        p = res.scalar_one_or_none()
        if not p:
            raise HTTPException(status_code=404, detail="Panchanama record not found")

        # Station tenancy authorization check (BUG-02)
        if not await verify_panchanama_station_access(user, p, session):
            raise HTTPException(status_code=403, detail="Permission Denied: Cross-station access forbidden")

        p_res = await session.execute(
            select(PanchanamaPanch).where(PanchanamaPanch.panchanama_id == p.id).order_by(PanchanamaPanch.panch_order)
        )
        panchas = p_res.scalars().all()
        p1 = next((pan for pan in panchas if pan.panch_order == 1), (panchas[0] if len(panchas) > 0 else None))
        p2 = next((pan for pan in panchas if pan.panch_order == 2), (panchas[1] if len(panchas) > 1 else None))

        c_docs = p.companion_docs or {}
        c_text = c_docs.get(f"consent_text_p{panch_order}") or c_docs.get("consent_text_p1") or ""

        # Avoid duplicate station name by resolving actual station_city / district
        type_spec = p.type_specific_data or {}
        station_city = type_spec.get("station_city") or type_spec.get("district")
        if not station_city and p.station_id:
            try:
                st_res = await session.execute(select(PoliceStation).where(PoliceStation.station_id == p.station_id))
                ps_obj = st_res.scalar_one_or_none()
                if ps_obj and ps_obj.district:
                    station_city = ps_obj.district
            except Exception:
                pass
        if not station_city and user:
            station_city = user.get("districtKn") or user.get("district") or ""
        if station_city and station_city.strip().lower() == p.police_station_name.strip().lower():
            station_city = ""

        # Dynamic Panch name resolution from consent and database record
        p1_consent = c_docs.get("consent_text_p1", "")
        p2_consent = c_docs.get("consent_text_p2", "")

        p1_name = (p1.full_name.strip() if p1 and p1.full_name and p1.full_name.strip() and p1.full_name.strip() != "—" else None)
        p2_name = (p2.full_name.strip() if p2 and p2.full_name and p2.full_name.strip() and p2.full_name.strip() != "—" else None)

        dynamic_p1_name = extract_panch_name_from_consent(p1_consent) or p1_name or "ಪಂಚರು #೧"
        dynamic_p2_name = extract_panch_name_from_consent(p2_consent) or p2_name or "ಪಂಚರು #೨"
        target_dynamic_name = dynamic_p2_name if int(panch_order) == 2 else dynamic_p1_name

        pdf_payload = {
            "type": "panch_consent",
            "data": {
                "police_station": p.police_station_name,
                "station_city": station_city,
                "consent_place": station_city or p.police_station_name,
                "consent_date": c_docs.get("consent_date") or (p.inspection_date.strftime("%d-%m-%Y") if p.inspection_date else ""),
                "crime_number": p.crime_number,
                "crime_year": p.crime_year,
                "sections_of_law": p.sections_of_law,
                "complainant_name": p.complainant_name or "—",
                "complainant_age": (p.type_specific_data or {}).get("complainant_age", "—"),
                "complainant_address": (p.type_specific_data or {}).get("complainant_address", "—"),
                "target_panch": int(panch_order),
                "dynamic_panch_name": target_dynamic_name,
                "panch_name": target_dynamic_name,
                "panch_1": {
                    "name": dynamic_p1_name,
                    "full_name": dynamic_p1_name,
                    "age": p1.age if p1 else "—",
                    "caste": p1.caste if p1 else "—",
                    "occupation": p1.occupation if p1 else "—",
                    "address": p1.address if p1 else "—"
                } if p1 else None,
                "panch_2": {
                    "name": dynamic_p2_name,
                    "full_name": dynamic_p2_name,
                    "age": p2.age if p2 else "—",
                    "caste": p2.caste if p2 else "—",
                    "occupation": p2.occupation if p2 else "—",
                    "address": p2.address if p2 else "—"
                } if p2 else None,
                "consent_text": c_text,
                "consent_title": c_docs.get("consent_title") or "ಒಪ್ಪಿಗೆ ಪತ್ರ",
                "to_designation": c_docs.get("to_designation") or "ಮಾನ್ಯ ಪೊಲೀಸ್ ಸಬ್ ಇನ್ಸ್‌ಪೆಕ್ಟರ್"
            }
        }

        target_pdf_url = get_pdf_endpoint()
        try:
            async with httpx.AsyncClient(timeout=60.0) as client:
                resp = await client.post(target_pdf_url, json=pdf_payload, headers={"X-Internal-Key": settings.PDF_INTERNAL_KEY})
                if resp.status_code != 200:
                    raise HTTPException(status_code=502, detail=f"PDF service error: {resp.text}")

                import io
                return StreamingResponse(
                    io.BytesIO(resp.content),
                    media_type="application/pdf",
                    headers={
                        "Content-Disposition": f"inline; filename=consent_panch_{panch_order}.pdf",
                        "Content-Type": "application/pdf",
                        "Cache-Control": "private, no-cache, no-store, must-revalidate",
                        "Pragma": "no-cache"
                    }
                )
        except httpx.RequestError as e:
            logger.error(f"Failed to connect to PDF microservice: {e}")
            raise HTTPException(status_code=503, detail="PDF microservice unreachable")


@router.post("/pdf/preview-consent")
async def preview_panch_consent_pdf(request: Request, payload: Dict[str, Any]):
    """Previews Panch Consent Letter PDF from raw form payload."""
    user = get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required")

    pdf_payload = {
        "type": "panch_consent",
        "data": payload
    }
    target_pdf_url = get_pdf_endpoint()
    try:
        async with httpx.AsyncClient(timeout=60.0) as client:
            resp = await client.post(target_pdf_url, json=pdf_payload, headers={"X-Internal-Key": settings.PDF_INTERNAL_KEY})
            if resp.status_code != 200:
                raise HTTPException(status_code=502, detail=f"PDF service error: {resp.text}")

            import io
            return StreamingResponse(
                io.BytesIO(resp.content),
                media_type="application/pdf",
                headers={"Content-Disposition": "inline; filename=preview_consent.pdf"}
            )
    except httpx.RequestError as e:
        logger.error(f"Failed to connect to PDF microservice: {e}")
        raise HTTPException(status_code=503, detail="PDF microservice unreachable")


# ═══════════════════════════════════════════════════════════════════════════════
# 7.3 GET /pdf/{id:path} — Dynamic On-Demand Panchanama PDF Stream (Zero Files)
# ═══════════════════════════════════════════════════════════════════════════════
@router.get("/pdf/{id:path}")
@router.get("/{id}/pdf")
async def stream_panchanama_pdf(id: str, request: Request):
    if "/notice/" in id:
        parts = id.split("/notice/")
        return await stream_panch_notice_pdf(parts[0], int(parts[1]) if parts[1].isdigit() else 1, request)
    if "/consent/" in id:
        parts = id.split("/consent/")
        return await stream_panch_consent_pdf(parts[0], int(parts[1]) if parts[1].isdigit() else 1, request)
    """
    Renders the official Panchanama PDF on the fly directly from DB fields
    using the Node.js PDF service on port 3001. Zero files saved on disk.
    """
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
            res = await session.execute(select(Panchanama).where(Panchanama.id == rec_id))
        else:
            res = await session.execute(select(Panchanama).where(Panchanama.panchanama_ref_no == id))
        p = res.scalar_one_or_none()
        if not p:
            raise HTTPException(status_code=404, detail="Panchanama not found")

        # Station tenancy authorization check (BUG-02)
        if not await verify_panchanama_station_access(user, p, session):
            raise HTTPException(status_code=403, detail="Permission Denied: Cross-station access forbidden")

        p_res = await session.execute(select(PanchanamaPanch).where(PanchanamaPanch.panchanama_id == p.id).order_by(PanchanamaPanch.panch_order))
        panchas = p_res.scalars().all()
        p1 = next((pan for pan in panchas if pan.panch_order == 1), (panchas[0] if len(panchas) > 0 else None))
        p2 = next((pan for pan in panchas if pan.panch_order == 2), (panchas[1] if len(panchas) > 1 else None))

        # Resolve station district dynamically
        raw_district = ""
        if p.station_id:
            st_res = await session.execute(select(PoliceStation).where(PoliceStation.station_id == p.station_id))
            st_obj = st_res.scalar_one_or_none()
            if st_obj and st_obj.district:
                raw_district = st_obj.district
        elif p.police_station_name:
            st_res = await session.execute(
                select(PoliceStation).where(
                    (PoliceStation.station_name == p.police_station_name) |
                    (PoliceStation.station_name.ilike(f"%{p.police_station_name}%"))
                ).limit(1)
            )
            st_obj = st_res.scalars().first()
            if st_obj and st_obj.district:
                raw_district = st_obj.district
        if not raw_district and user:
            raw_district = user.get("district") or user.get("districtKn") or ""

        dist_en, dist_kn, header_dist_kn, header_dist_en = resolve_district_details(raw_district)

        type_spec = p.type_specific_data or {}
        pdf_payload = {
            "type": "panchanama",
            "data": {
                "crime_number": p.crime_number,
                "crime_year": p.crime_year,
                "police_station": p.police_station_name,
                "district": dist_kn or dist_en or raw_district,
                "district_en": dist_en,
                "district_kn": dist_kn,
                "header_district_kn": header_dist_kn,
                "header_district_en": header_dist_en,
                "sections_of_law": p.sections_of_law,
                "panchanama_type": p.panchanama_type,
                "inspection_date": p.inspection_date.strftime("%d-%m-%Y") if p.inspection_date else "",
                "start_time": p.start_time.strftime("%I:%M %p") if p.start_time else "",
                "end_time": p.end_time.strftime("%I:%M %p") if p.end_time else (type_spec.get("end_time") or ""),
                "complainant_name": p.complainant_name or "",
                "io_name": p.io_name or transliterate_officer_name_kn(user.get("name") if user else "NIRANJAN"),
                "io_designation": p.io_designation or transliterate_officer_designation_kn(user.get("designation") if user else "Sub-Inspector"),
                "body_paragraph_1": p.body_paragraph_1 or "",
                "body_paragraph_2": p.body_paragraph_2 or "",
                "concluding_paragraph": p.concluding_paragraph or "",
                "summary_narrative": p.body_paragraph_1 or "",
                "spot_observation": p.body_paragraph_2 or "",
                "panchanama_text": f"{p.body_paragraph_1 or ''}\n\n{p.body_paragraph_2 or ''}\n\n{p.concluding_paragraph or ''}".strip(),
                "boundaries": type_spec.get("boundaries") or {},
                "boundaries_data": type_spec.get("boundaries") or {},
                "seizure_items": type_spec.get("seized_articles") or [],
                "type_specific_data": type_spec,
                "vehicle_details": type_spec.get("vehicle_details"),
                "seized_articles": type_spec.get("seized_articles") or [],
                "digital_details": type_spec.get("digital_details"),
                "release_details": type_spec.get("release_details"),
                "pf_number": type_spec.get("pf_number") or p.panchanama_ref_no,
                "seizure_location": type_spec.get("seizure_location") or "",
                "produced_by": type_spec.get("produced_by"),
                "search_location": type_spec.get("search_location"),
                "possessor_name": type_spec.get("possessor_name"),
                "court_name": type_spec.get("court_name"),
                "court_order_no": type_spec.get("court_order_no"),
                "mutual_search_note": type_spec.get("mutual_search_note"),
                "panchas": [
                    {
                        "full_name": pan.full_name,
                        "name": pan.full_name,
                        "father_name": pan.father_name,
                        "age": pan.age,
                        "caste": pan.caste,
                        "occupation": pan.occupation,
                        "address": pan.address,
                        "mobile_number": pan.mobile_number,
                        "mobile": pan.mobile_number
                    } for pan in panchas
                ],
                "panch_1": {
                    "full_name": p1.full_name if p1 else "—",
                    "father_name": p1.father_name if p1 else "",
                    "age": p1.age if p1 else "—",
                    "caste": p1.caste if p1 else "",
                    "occupation": p1.occupation if p1 else "",
                    "address": p1.address if p1 else "—",
                    "mobile_number": p1.mobile_number if p1 else ""
                } if p1 else None,
                "panch_2": {
                    "full_name": p2.full_name if p2 else "—",
                    "father_name": p2.father_name if p2 else "",
                    "age": p2.age if p2 else "—",
                    "caste": p2.caste if p2 else "",
                    "occupation": p2.occupation if p2 else "",
                    "address": p2.address if p2 else "—",
                    "mobile_number": p2.mobile_number if p2 else ""
                } if p2 else None
            }
        }

        target_pdf_url = get_pdf_endpoint()
        try:
            async with httpx.AsyncClient(timeout=60.0) as client:
                resp = await client.post(target_pdf_url, json=pdf_payload, headers={"X-Internal-Key": settings.PDF_INTERNAL_KEY})
                if resp.status_code != 200:
                    raise HTTPException(status_code=502, detail=f"PDF rendering service error: {resp.text}")

                import io
                safe_crime = (p.crime_number or "panchanama").replace("/", "_")
                return StreamingResponse(
                    io.BytesIO(resp.content),
                    media_type="application/pdf",
                    headers={
                        "Content-Disposition": f"inline; filename=panchanama_{safe_crime}.pdf",
                        "Content-Type": "application/pdf",
                        "Cache-Control": "private, no-cache, no-store, must-revalidate",
                        "Pragma": "no-cache"
                    }
                )
        except httpx.RequestError as e:
            logger.error(f"Failed to connect to PDF microservice: {e}")
            raise HTTPException(status_code=503, detail="PDF microservice unreachable")


# ═══════════════════════════════════════════════════════════════════════════════
# 7.4 GET /{id:path} — Retrieve Full Panchanama Details for Workstation Hydration
# ═══════════════════════════════════════════════════════════════════════════════
@router.get("/{id:path}")
async def get_panchanama_record(request: Request, id: str):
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
            res = await session.execute(select(Panchanama).where(Panchanama.id == rec_id))
        else:
            res = await session.execute(select(Panchanama).where(Panchanama.panchanama_ref_no == id))
        p = res.scalar_one_or_none()
        if not p:
            raise HTTPException(status_code=404, detail="Panchanama record not found")

        # Station tenancy authorization check (BUG-06 IDOR fix)
        if not await verify_panchanama_station_access(user, p, session):
            raise HTTPException(status_code=403, detail="Permission Denied: Cross-station panchanama lookup is forbidden.")

        # Fetch panchas
        p_res = await session.execute(select(PanchanamaPanch).where(PanchanamaPanch.panchanama_id == p.id).order_by(PanchanamaPanch.panch_order))
        panchas = p_res.scalars().all()

        panchas_list = []
        for pan in panchas:
            panchas_list.append({
                "id": str(pan.id),
                "panch_order": pan.panch_order,
                "full_name": pan.full_name,
                "father_name": pan.father_name,
                "age": pan.age,
                "caste": pan.caste,
                "occupation": pan.occupation,
                "address": pan.address,
                "mobile_number": pan.mobile_number
            })

        clean_audio = p.audio_path
        if not clean_audio or str(clean_audio).startswith("blob:"):
            cand = (p.type_specific_data or {}).get("audio_url")
            if cand and not str(cand).startswith("blob:"):
                clean_audio = cand
            else:
                clean_audio = None

        clean_type_spec = dict(p.type_specific_data or {})
        if clean_audio:
            clean_type_spec["audio_url"] = clean_audio
        elif "audio_url" in clean_type_spec and str(clean_type_spec["audio_url"]).startswith("blob:"):
            clean_type_spec.pop("audio_url", None)

        b_data = clean_type_spec.get("boundaries") or {}
        if not isinstance(b_data, dict):
            b_data = {}
        if not b_data.get("east") or not b_data.get("west") or not b_data.get("north") or not b_data.get("south"):
            ext_b = parse_boundaries_from_kannada_text(p.body_paragraph_2 or "")
            for k in ["east", "west", "north", "south"]:
                if not b_data.get(k) and ext_b.get(k):
                    b_data[k] = ext_b[k]
        clean_type_spec["boundaries"] = b_data

        return {
            "id": str(p.id),
            "case_ref_no": p.case_ref_no,
            "panchanama_ref_no": p.panchanama_ref_no,
            "crime_number": p.crime_number,
            "crime_year": p.crime_year,
            "police_station_name": p.police_station_name,
            "sections_of_law": p.sections_of_law,
            "panchanama_type": p.panchanama_type,
            "inspection_date": p.inspection_date.strftime("%d-%m-%Y") if p.inspection_date else "",
            "start_time": p.start_time.strftime("%I:%M %p") if p.start_time else "",
            "end_time": p.end_time.strftime("%I:%M %p") if p.end_time else ((p.type_specific_data or {}).get("end_time") or ""),
            "io_name": p.io_name,
            "io_designation": p.io_designation,
            "complainant_name": p.complainant_name,
            "complaint_letter_text": p.complaint_letter_text,
            "raw_transcript_text": p.raw_transcript_text,
            "body_paragraph_1": p.body_paragraph_1,
            "body_paragraph_2": p.body_paragraph_2,
            "concluding_paragraph": p.concluding_paragraph,
            "panchanama_text": f"{p.body_paragraph_1 or ''}\n\n{p.body_paragraph_2 or ''}\n\n{p.concluding_paragraph or ''}".strip(),
            "boundaries_data": b_data,
            "boundaries": b_data,
            "seizure_items": (clean_type_spec.get("seized_articles") or []),
            "type_specific_data": clean_type_spec,
            "supporting_documents": p.supporting_documents or [],
            "files": p.supporting_documents or [],
            "audio_path": clean_audio,
            "audio_url": clean_audio,
            "companion_docs": p.companion_docs or {},
            "panchas": panchas_list,
            "draft_step": p.draft_step,
            "letter_language": p.letter_language,
            "status": p.status,
            "created_at": p.created_at.isoformat() if p.created_at else None,
            "updated_at": p.updated_at.isoformat() if p.updated_at else None
        }


# ═══════════════════════════════════════════════════════════════════════════════
# 7.5 DELETE /{id:path} — Delete Panchanama Record (by UUID or Reference No)
# ═══════════════════════════════════════════════════════════════════════════════
@router.delete("/{id:path}")
async def delete_panchanama_record(request: Request, id: str):
    user = get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required")
    from app.api.v1.auth_cases import _is_senior
    if not _is_senior(user):
        raise HTTPException(
            status_code=403,
            detail="Permission Denied: Only Senior Officers (Sub-Inspector, Inspector, SHO) can delete Panchanama records."
        )

    rec_id = None
    try:
        rec_id = uuid.UUID(id)
    except Exception:
        pass

    async with AsyncSessionLocal() as session:
        if rec_id:
            res = await session.execute(select(Panchanama).where(Panchanama.id == rec_id))
        else:
            res = await session.execute(select(Panchanama).where(Panchanama.panchanama_ref_no == id))
        p = res.scalar_one_or_none()
        if not p:
            raise HTTPException(status_code=404, detail="Panchanama record not found")

        # Station isolation: officers/admins can only delete records from their own station
        if not await verify_panchanama_station_access(user, p, session):
            raise HTTPException(status_code=403, detail="Permission Denied: Cross-station deletion is forbidden.")

        # Statutory immutability: Finalized statutory records cannot be deleted under BNSS / Police Act
        if (p.status or "").strip().lower() == "finalized":
            raise HTTPException(
                status_code=403,
                detail="Statutory Prohibition: Finalized Panchanama records cannot be deleted under BNSS / Police Act."
            )

        await session.delete(p)
        await session.commit()
        return {"status": "success", "message": "Panchanama record deleted successfully", "id": id}




