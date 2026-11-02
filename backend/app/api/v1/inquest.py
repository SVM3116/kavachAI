import os
import re
import uuid
import json
import logging
import hashlib
import time
import httpx
from datetime import datetime, date, time as dt_time
from typing import Optional, Dict, Any, List, Tuple
from fastapi import APIRouter, HTTPException, Request, UploadFile, File, Form, Depends
from fastapi.responses import FileResponse, StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy import select, desc, or_, and_, func, text
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.exc import IntegrityError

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
from app.models.inquest_models import Inquest, InquestPanch
from app.core.station_isolation import (
    resolve_user_station_context,
    build_station_query_filter,
    verify_record_station_access,
    register_media_station_file,
    verify_media_file_station_access
)
from app.api.v1.auth_cases import resolve_receiving_officer_id
from services.inquest_service import (
    generate_inquest_draft,
    extract_inquest_data,
    transliterate_officer_name_kn,
    transliterate_officer_designation_kn,
    strip_stars,
    parse_q1_panchas
)

TEMP_DIR = os.path.join(tempfile.gettempdir(), "kavach_audio")
os.makedirs(TEMP_DIR, exist_ok=True)

STORAGE_INQUEST_DIR = os.path.join(settings.UPLOAD_DIR, "inquest")
os.makedirs(STORAGE_INQUEST_DIR, exist_ok=True)

logger = logging.getLogger("kavachai.inquest_api")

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
    "Hubbali-Dharwad": "ಹುಬ್ಬಳ್ಳಿ-ಧಾರವಾಡ",
    "Hubballi-Dharwad": "ಹುಬ್ಬಳ್ಳಿ-ಧಾರವಾಡ",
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

DISTRICT_EN_MAP = {v: k for k, v in DISTRICT_KN_MAP.items()}

def resolve_district_kn(district_name: Optional[str]) -> str:
    if not district_name:
        return ""
    d_clean = str(district_name).strip()
    return DISTRICT_KN_MAP.get(d_clean, d_clean)

def resolve_district_details(raw_district: Optional[str]) -> Tuple[str, str, str, str]:
    """
    Given any district input (English, Kannada, or empty), dynamically resolves:
    (district_en, district_kn, header_district_kn, header_district_en)
    Without hardcoding any specific district.
    """
    if not raw_district:
        return ("", "", "ಕರ್ನಾಟಕ ರಾಜ್ಯ ಪೊಲೀಸ್", "KARNATAKA STATE POLICE")
    
    clean = str(raw_district).strip()
    district_kn = DISTRICT_KN_MAP.get(clean, clean)
    district_en = DISTRICT_EN_MAP.get(clean, DISTRICT_EN_MAP.get(district_kn, clean))
    
    kn_base = re.sub(r'\s*(?:ಜಿಲ್ಲೆ|ಜಿಲ್ಲಾ\s*ಪೊಲೀಸ್)$', '', district_kn).strip()
    en_base = re.sub(r'\s*(?:District|District\s*Police)$', '', district_en, flags=re.IGNORECASE).strip()
    
    header_kn = f"{kn_base} ಜಿಲ್ಲಾ ಪೊಲೀಸ್" if kn_base else "ಕರ್ನಾಟಕ ರಾಜ್ಯ ಪೊಲೀಸ್"
    header_en = f"{en_base.upper()} DISTRICT POLICE" if en_base else "KARNATAKA STATE POLICE"
    
    return (en_base, kn_base, header_kn, header_en)

router = APIRouter(prefix="/api/v1/inquest", tags=["AI Inquest Workstation"])

def get_pdf_endpoint() -> str:
    raw_url = getattr(settings, "PDF_SERVICE_URL", None) or os.getenv("PDF_SERVICE_URL") or f"http://localhost:{getattr(settings, 'PDF_SERVICE_PORT', 3001)}"
    raw_url = str(raw_url).rstrip("/")
    if not raw_url.endswith("/generate-pdf"):
        raw_url = f"{raw_url}/generate-pdf"
    return raw_url

# ── Dynamic Auth Helper (No Hardcoding) ───────────────────────────────────────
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
        return None
    except Exception:
        return None


async def verify_inquest_station_access(user: Optional[dict], inquest: Inquest, session) -> bool:
    """Verifies that the authenticated user belongs to the same station as the inquest record (BUG-06 & BUG-12)."""
    if not user:
        return False
    user_role = (user.get("role") or "officer").lower()
    if user_role == "developer" and not user.get("stationCode") and not user.get("station"):
        return True

    return await verify_record_station_access(
        user=user,
        record_station_id=inquest.station_id,
        record_station_name=inquest.police_station_name,
        record_ref_no=inquest.inquest_ref_no,
        record_io_id=inquest.io_id,
        session=session
    )



# ── Pydantic Request Models ──────────────────────────────────────────────────
class TranscribeRequest(BaseModel):
    file_path: str
    language: str = "kn"
    model: str = "gemini-3.5-flash"

class GenerateInquestDraftRequest(BaseModel):
    fir_metadata: Optional[Dict[str, Any]] = {}
    complaint_letter: Optional[str] = ""
    fir_contents: Optional[str] = ""
    transcript_text: str
    language: str = "kn"
    officer_details: Optional[Dict[str, Any]] = None


# ═══════════════════════════════════════════════════════════════════════════════
# 1. GET /cases-lookup — Auto-fill Step 1 from registered FIRs
# ═══════════════════════════════════════════════════════════════════════════════
@router.get("/cases-lookup")
async def get_cases_lookup(request: Request):
    """Returns registered FIRs for linking into Step 1 (identical to panchanama)."""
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

            st_district = ""
            if c.district:
                st_district = c.district
            elif c.station and c.station.district:
                st_district = c.station.district
            elif user:
                st_district = user.get("districtKn") or user.get("district") or ""
            st_district = resolve_district_kn(st_district)

            cases_list.append({
                "id": str(c.complaint_id),
                "case_ref_no": ref,
                "crime_number": str(crime_no),
                "crime_year": crime_yr,
                "police_station": station_name,
                "sections_of_law": c.act_and_section or "",
                "district": st_district,
                "place_of_occurrence": c.place_of_occurrence or "",
                "complainant_name": c.complainant_name or "",
                "father_husband_name": c.father_husband_name or "",
                "complainant_age": c.complainant_age or "",
                "complainant_occupation": c.complainant_occupation or "",
                "complainant_address": c.complainant_address or "",
                "complainant_phone": c.complainant_phone or "",
                "complaint_letter": c.formal_complaint_letter or c.fir_contents or c.raw_transcript_text or "",
                "fir_contents": c.fir_contents or "",
                "fir_copy_url": getattr(c, "fir_copy_url", None) or getattr(c, "pdf_url", None) or f"/api/v1/fir/{c.complaint_id}/pdf",
                "created_at": c.created_at.isoformat() if c.created_at else None
            })

        return {"cases": cases_list}


# ═══════════════════════════════════════════════════════════════════════════════
# 2. POST /upload-media — Field Audio Upload
# ═══════════════════════════════════════════════════════════════════════════════
@router.post("/upload-media")
async def upload_inquest_media(
    request: Request,
    file: UploadFile = File(...),
    media_type: str = Form("audio")
):
    user = get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required")

    contents = await file.read()
    if not contents:
        raise HTTPException(status_code=400, detail="Empty file uploaded")

    sha256_hash = hashlib.sha256(contents).hexdigest()

    ext = os.path.splitext(file.filename)[1].lower() or ".wav"
    safe_filename = f"inq_{int(time.time()*1000)}_{uuid.uuid4().hex[:8]}{ext}"
    local_path = os.path.join(STORAGE_INQUEST_DIR, safe_filename)

    with open(local_path, "wb") as f:
        f.write(contents)

    logger.info(f"Inquest media saved: {local_path} (Hash: {sha256_hash[:16]}...)")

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
# 2.5 POST /preprocess_audio — DeepFilterNet Voice Enhancement
# ═══════════════════════════════════════════════════════════════════════════════
@router.post("/preprocess_audio")
async def preprocess_inquest_audio(
    request: Request,
    file: UploadFile = File(...),
    apply_cleaning: str = Form("false")
):
    user = get_current_user(request)
    if user:
        logger.info(f"Inquest audio preprocessing for user: {user.get('kgidNumber') or user.get('name')}")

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
        temp_path = os.path.join(TEMP_DIR, f"inq_raw_{unique_id}{ext}")
        contents = await file.read()
        if not contents:
            raise HTTPException(status_code=400, detail="Empty audio file uploaded")

        with open(temp_path, "wb") as f:
            f.write(contents)

        loop = asyncio.get_running_loop()

        if should_clean:
            cleaned_path = await clean_audio_file_async(temp_path)
            latency = time.time() - start_ts
            wav_filename = f"INQUEST_ENHANCED_{unique_id}.wav"
            wav_local = os.path.join(TEMP_DIR, wav_filename)
            src = cleaned_path if (cleaned_path and os.path.exists(cleaned_path)) else temp_path
            shutil.copy2(src, wav_local)
            if cleaned_path and cleaned_path != temp_path and os.path.exists(cleaned_path):
                try:
                    os.remove(cleaned_path)
                except Exception:
                    pass

            mp3_filename = f"INQUEST_ENHANCED_{unique_id}.mp3"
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
            upload_audio_to_gcs(wav_local, wav_filename, subfolder="inquest", is_temp=True)
            if os.path.exists(mp3_local):
                upload_audio_to_gcs(mp3_local, mp3_filename, subfolder="inquest", is_temp=True)

            wav_proxy = f"/api/v1/inquest/audio/{wav_filename}"
            mp3_proxy = f"/api/v1/inquest/audio/{mp3_filename}" if os.path.exists(mp3_local) else wav_proxy
            success = True

            return {
                "status": "success",
                "message": "Inquest audio voice enhancement completed.",
                "cleaned_audio_path": wav_proxy,
                "preview_audio_path": mp3_proxy,
                "cleaning_applied": True,
                "filename": wav_filename,
                "latency": round(latency, 2)
            }
        else:
            mp3_filename = f"INQUEST_ORIGINAL_{unique_id}.mp3"
            mp3_local = os.path.join(TEMP_DIR, mp3_filename)
            ffmpeg_cmd = ["ffmpeg", "-y", "-i", temp_path, "-vn", "-ar", "44100", "-ac", "2", "-b:a", "128k", mp3_local]
            ffmpeg_res = _sp.run(ffmpeg_cmd, capture_output=True, text=True, timeout=120)
            latency = time.time() - start_ts

            if ffmpeg_res.returncode != 0 or not os.path.exists(mp3_local) or os.path.getsize(mp3_local) < 100:
                shutil.copy2(temp_path, mp3_local)

            from app.core.audio_stream_service import upload_audio_to_gcs
            upload_audio_to_gcs(mp3_local, mp3_filename, subfolder="inquest", is_temp=True)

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

            mp3_proxy = f"/api/v1/inquest/audio/{mp3_filename}"
            success = True
            return {
                "status": "success",
                "message": "Inquest audio converted to seekable MP3.",
                "cleaned_audio_path": mp3_proxy,
                "preview_audio_path": mp3_proxy,
                "cleaning_applied": False,
                "filename": mp3_filename,
                "latency": round(latency, 2)
            }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Inquest audio preprocessing error: {e}", exc_info=True)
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
# 2.8 GET /audio/{filename} — Stream Inquest Audio
# ═══════════════════════════════════════════════════════════════════════════════
@router.get("/audio/{filename}")
async def stream_inquest_audio(filename: str, request: Request):
    user = get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required to stream inquest audio")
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
                detail="Permission Denied: Cross-station inquest audio access is strictly forbidden."
            )

    from app.core.audio_stream_service import stream_module_audio
    local_dirs = [
        STORAGE_INQUEST_DIR,
        settings.AUDIO_UPLOAD_DIR,
        TEMP_DIR,
        os.path.dirname(StorageManager.resolve_file_path(safe_filename)) if StorageManager.resolve_file_path(safe_filename) else ""
    ]
    return await stream_module_audio(
        filename=safe_filename,
        request=request,
        module="inquest",
        local_dirs=local_dirs
    )


async def _resolve_inquest_record(
    identifier: str,
    session: AsyncSession,
    user: dict,
    load_panchas: bool = False
) -> Optional[Inquest]:
    """
    Safely resolves an Inquest record by UUID or inquest_ref_no.
    If multiple records share a reference number across different stations,
    prioritizes the record belonging to the authenticated officer's station.
    """
    clean_id = (identifier or "").strip()
    rec_id = None
    try:
        rec_id = uuid.UUID(clean_id)
    except Exception:
        pass

    if rec_id:
        stmt = select(Inquest).where(Inquest.id == rec_id)
        if load_panchas:
            stmt = stmt.options(selectinload(Inquest.panchas))
        res = await session.execute(stmt)
        return res.scalar_one_or_none()

    # Query by inquest_ref_no
    stmt = select(Inquest).where(Inquest.inquest_ref_no == clean_id)
    if load_panchas:
        stmt = stmt.options(selectinload(Inquest.panchas))
    res = await session.execute(stmt)
    records = []
    if hasattr(res, "scalars"):
        try:
            records = res.scalars().all()
        except Exception:
            records = []
    if not records and hasattr(res, "scalar_one_or_none"):
        try:
            single = res.scalar_one_or_none()
            if single:
                records = [single]
        except Exception:
            pass

    if not records:
        return None
    if len(records) == 1:
        return records[0]

    user_st_ctx = await resolve_user_station_context(user, session)
    caller_st_ids = set()
    if user_st_ctx and user_st_ctx.get("station_ids"):
        caller_st_ids.update(user_st_ctx["station_ids"])
    user_raw_st = user.get("station_id") or user.get("stationId")
    if user_raw_st:
        try:
            caller_st_ids.add(uuid.UUID(str(user_raw_st)))
        except Exception:
            pass
        caller_st_ids.add(str(user_raw_st))

    station_str_set = {str(s) for s in caller_st_ids}
    station_matches = [r for r in records if r.station_id in caller_st_ids or str(getattr(r, "station_id", "")) in station_str_set]
    return station_matches[0] if station_matches else records[0]


# ═══════════════════════════════════════════════════════════════════════════════
# 2.9 GET /{id}/audio — Stream Inquest Audio by Record ID
# ═══════════════════════════════════════════════════════════════════════════════
@router.get("/{id}/audio")
async def stream_inquest_record_audio(id: str, request: Request):
    user = get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required to stream inquest audio")

    async with AsyncSessionLocal() as session:
        p = await _resolve_inquest_record(id, session, user, load_panchas=False)
        if not p:
            raise HTTPException(status_code=404, detail="Inquest record not found")
        if not await verify_inquest_station_access(user, p, session):
            raise HTTPException(status_code=403, detail="Permission Denied: Cross-station access forbidden")

        audio_candidates = []
        if p.audio_path and not str(p.audio_path).startswith("blob:"):
            audio_candidates.append(p.audio_path)
        form_audio = (p.form_145_data or {}).get("audio_url") if isinstance(p.form_145_data, dict) else None
        if form_audio and not str(form_audio).startswith("blob:"):
            audio_candidates.append(form_audio)
        if hasattr(p, "audio_url") and p.audio_url and not str(p.audio_url).startswith("blob:"):
            audio_candidates.append(p.audio_url)

        from app.core.audio_stream_service import stream_module_audio
        local_dirs = [STORAGE_INQUEST_DIR, settings.AUDIO_UPLOAD_DIR, TEMP_DIR]

        target_name = None
        for cand in audio_candidates:
            target_name = os.path.basename(str(cand).split("?")[0])
            break
        if not target_name:
            raise HTTPException(
                status_code=404,
                detail="No audio recording attached to this Inquest record."
            )

        return await stream_module_audio(
            filename=target_name,
            request=request,
            module="inquest",
            local_dirs=local_dirs
        )


# ═══════════════════════════════════════════════════════════════════════════════
# 3. POST /transcribe — Speech to Text via Gemini 3.5 Flash
# ═══════════════════════════════════════════════════════════════════════════════
@router.post("/transcribe")
async def transcribe_inquest_audio(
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

    logger.info(f"Inquest audio transcription for user: {user.get('kgidNumber') or user.get('name')}")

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
                for gcs_prefix in ["audio/temp", "audio/permanent", "media/inquest"]:
                    blob = bucket_obj.blob(f"{gcs_prefix}/{fname}")
                    if blob.exists():
                        logger.info("Downloading inquest audio from GCS for transcription",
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
                logger.warning(f"GCS download failed for inquest transcription ({fname}): {gcs_err}")

        if not target_path:
            candidate_paths = [
                os.path.join(STORAGE_INQUEST_DIR, fname),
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
        temp_input = os.path.join(TEMP_DIR, f"inq_direct_{unique_id}{ext}")
        perm_input = os.path.join(STORAGE_INQUEST_DIR, f"inq_direct_{unique_id}{ext}")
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
                cleaned_audio_path = f"/api/v1/inquest/audio/{os.path.basename(temp_input)}"
            else:
                # Compulsorily convert non-WAV to 128k MP3
                mp3_name = f"INQUEST_DIRECT_{unique_id}.mp3"
                mp3_temp = os.path.join(TEMP_DIR, mp3_name)
                mp3_perm = os.path.join(STORAGE_INQUEST_DIR, mp3_name)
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
                cleaned_audio_path = f"/api/v1/inquest/audio/{os.path.basename(target_path)}"
            should_cleanup = False

            if target_path and os.path.exists(target_path):
                from app.core.audio_stream_service import upload_audio_to_gcs
                upload_audio_to_gcs(target_path, os.path.basename(target_path), subfolder="inquest", is_temp=True)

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
                upload_audio_to_gcs(mp3_temp, mp3_name, subfolder="inquest", is_temp=True)
            
            returned_audio_path = f"/api/v1/inquest/audio/{mp3_name}"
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
            "cleaned_audio_path": returned_audio_path or f"/api/v1/inquest/audio/{os.path.basename(target_path)}"
        }
    except Exception as e:
        logger.error(f"Inquest transcription error: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail="Inquest audio transcription temporarily unavailable. Please retry.")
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
# 4. POST /generate-draft — AI Generate Form 145 Q&A from Transcript
# ═══════════════════════════════════════════════════════════════════════════════
@router.post("/generate-draft")
async def generate_inquest_draft_endpoint(request: Request, payload: GenerateInquestDraftRequest):
    user = get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required")

    if not payload.transcript_text or not payload.transcript_text.strip():
        raise HTTPException(status_code=400, detail="transcript_text is required")

    officer_details = payload.officer_details or {}
    if not officer_details.get("name"):
        officer_details["name"] = user.get("nameKn") or user.get("name") or ""
    if not officer_details.get("designation"):
        officer_details["designation"] = user.get("designation") or ""
    if not officer_details.get("station"):
        officer_details["station"] = user.get("stationKn") or user.get("station") or ""
    if not officer_details.get("kgid"):
        officer_details["kgid"] = user.get("kgidNumber") or ""

    try:
        loop = asyncio.get_running_loop()
        result = await loop.run_in_executor(
            None,
            functools.partial(
                generate_inquest_draft,
                payload.transcript_text,
                payload.fir_metadata,
                payload.language,
                officer_details,
                payload.complaint_letter or "",
                payload.fir_contents or ""
            )
        )

        return {
            "status": "success",
            "draft": result,
            "language": payload.language
        }
    except Exception as e:
        logger.error(f"Inquest draft generation failed: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail="Inquest draft generation temporarily unavailable. Please retry.")


# ═══════════════════════════════════════════════════════════════════════════════
# 5. POST /upload-evidence — Evidence Upload with SHA-256
# ═══════════════════════════════════════════════════════════════════════════════
@router.post("/upload-evidence")
async def inquest_upload_evidence_file(
    request: Request,
    file: UploadFile = File(...),
    category: str = Form("photo"),
    label: str = Form("")
):
    user = get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required to upload inquest evidence")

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
        safe_filename = f"inq_ev_{int(time.time()*1000)}_{uuid.uuid4().hex[:8]}{ext_dot}"
        local_path = os.path.join(STORAGE_INQUEST_DIR, safe_filename)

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
                "path": f"/api/v1/inquest/evidence/{safe_filename}",
                "local_path": local_path,
                "hash_sha256": sha256_hash,
                "size_bytes": len(contents),
                "category": category,
                "label": label or file.filename,
                "uploaded_at": datetime.now().isoformat()
            }
        }


# ═══════════════════════════════════════════════════════════════════════════════
# 5.5 GET /evidence/{filename} — Serve Evidence File
# ═══════════════════════════════════════════════════════════════════════════════
@router.get("/evidence/{filename:path}")
async def serve_inquest_evidence(filename: str, request: Request):
    """
    Streams an evidence file for in-browser preview (PDF, images, audio, video)
    with token authentication, GCS streaming, and Range request support.
    """
    user = get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required to access inquest evidence")

    from app.api.v1.media import _stream_media_core
    return await _stream_media_core(request, filename)


# ═══════════════════════════════════════════════════════════════════════════════
# 6. POST /generate-ref-no — Generate Inquest Reference Number
# ═══════════════════════════════════════════════════════════════════════════════
@router.post("/generate-ref-no")
async def generate_inquest_ref_no(
    request: Request,
    payload: Dict[str, Any] = None
):
    user = get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required")

    if not payload:
        try:
            payload = await request.json()
        except Exception:
            payload = {}

    crime_no = payload.get("crime_number", "0")
    crime_yr = payload.get("crime_year", datetime.now().year)

    async with AsyncSessionLocal() as session:
        user_st_ctx = await resolve_user_station_context(user, session)
        st_id = user_st_ctx.get("station_id") if user_st_ctx else None
        st_condition = (Inquest.station_id == st_id) if st_id else True
        count_result = await session.execute(
            select(func.count(Inquest.id)).where(
                Inquest.crime_number == str(crime_no),
                Inquest.crime_year == int(crime_yr),
                st_condition,
                Inquest.status == "finalized"
            )
        )
        existing_count = count_result.scalar() or 0
        seq = existing_count + 1

    ref_no = f"INQ/{crime_no}/{crime_yr}/{seq}"
    return {"inquest_ref_no": ref_no, "sequence": seq}


# ═══════════════════════════════════════════════════════════════════════════════
# 7. POST /save-draft — Upsert Inquest Draft
# ═══════════════════════════════════════════════════════════════════════════════
@router.post("/save-draft")
async def save_inquest_draft(request: Request):
    user = get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required")

    try:
        payload = await request.json()
    except Exception:
        payload = {}

    async with AsyncSessionLocal() as session:
        record_id = None
        target_id_raw = payload.get("id") or payload.get("inquest_id") or payload.get("inquestId")
        if target_id_raw:
            try:
                record_id = uuid.UUID(str(target_id_raw))
            except Exception:
                record_id = None

        inquest = None
        if record_id:
            res = await session.execute(select(Inquest).where(Inquest.id == record_id))
            inquest = res.scalar_one_or_none()

        if inquest:
            if not await verify_inquest_station_access(user, inquest, session):
                raise HTTPException(status_code=403, detail="Permission Denied: Cross-station inquest access is forbidden.")
            if inquest.status == "finalized":
                raise HTTPException(
                    status_code=403,
                    detail="This inquest report has been finalized and registered. It cannot be modified."
                )

        case_ref = payload.get("case_ref_no") or payload.get("caseRefNo")
        if not inquest and case_ref:
            res = await session.execute(
                select(Inquest).where(
                    (Inquest.case_ref_no == case_ref) &
                    (Inquest.status == "draft")
                ).order_by(desc(Inquest.updated_at))
            )
            inquest = res.scalars().first()
            if inquest:
                if not await verify_inquest_station_access(user, inquest, session):
                    raise HTTPException(status_code=403, detail="Permission Denied: Cross-station inquest access is forbidden.")
                if inquest.status == "finalized":
                    raise HTTPException(
                        status_code=403,
                        detail="This inquest report has been finalized and registered. It cannot be modified."
                    )

        if not inquest:
            new_id = record_id if record_id else uuid.uuid4()
            inquest = Inquest(id=new_id)
            session.add(inquest)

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

        start_dt_time = parse_simple_time(payload.get("start_time"))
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
            inquest.case_ref_no = str(inc_case_ref).strip()

        inc_crime = payload.get("crime_number")
        if inc_crime and str(inc_crime).strip() and str(inc_crime).strip() != "Draft":
            inquest.crime_number = str(inc_crime).strip()
        elif not inquest.crime_number:
            inquest.crime_number = "Draft"

        if clean_yr:
            inquest.crime_year = clean_yr

        inc_ps = payload.get("police_station_name")
        if inc_ps and str(inc_ps).strip() and str(inc_ps).strip() != "Police Station":
            inquest.police_station_name = str(inc_ps).strip()
        elif not inquest.police_station_name:
            inquest.police_station_name = (
                (user.get("station") if user else None)
                or (user.get("stationKn") if user else None)
                or "Police Station"
            )

        inc_sec = payload.get("sections_of_law")
        if inc_sec and str(inc_sec).strip() and str(inc_sec).strip() != "Under Investigation":
            inquest.sections_of_law = str(inc_sec).strip()
        elif not inquest.sections_of_law:
            inquest.sections_of_law = "Under Investigation"

        # District & Sub-division
        inc_dist = payload.get("district")
        if inc_dist and str(inc_dist).strip():
            inquest.district = resolve_district_kn(str(inc_dist).strip())
        elif not inquest.district:
            inquest.district = resolve_district_kn(
                (user.get("districtKn") if user else None)
                or (user.get("district") if user else None)
                or ""
            )

        inc_subdiv = payload.get("sub_division")
        if inc_subdiv and str(inc_subdiv).strip():
            inquest.sub_division = str(inc_subdiv).strip()
        elif not inquest.sub_division and user and user.get("circleSubDivision"):
            inquest.sub_division = user.get("circleSubDivision")

        # UDR Number
        if "udr_number" in payload:
            inc_udr = payload.get("udr_number")
            if inc_udr is not None and str(inc_udr).strip():
                inquest.udr_number = str(inc_udr).strip()
            else:
                inquest.udr_number = None

        # Timing & Location
        if parsed_date:
            inquest.inspection_date = parsed_date
        elif not inquest.inspection_date:
            inquest.inspection_date = date.today()

        if "start_time" in payload and start_dt_time is not None:
            inquest.start_time = start_dt_time
        elif not inquest.start_time:
            inquest.start_time = dt_time(10, 0)

        if "end_time" in payload:
            inquest.end_time = end_dt_time

        # IO Kannada details
        raw_io_name = payload.get("io_name")
        if raw_io_name is not None and str(raw_io_name).strip():
            inquest.io_name = str(raw_io_name).strip()
        elif not inquest.io_name:
            u_name = user.get("name") or user.get("full_name") or user.get("nameKn") or ""
            inquest.io_name = transliterate_officer_name_kn(u_name)

        raw_io_desig = payload.get("io_designation")
        if raw_io_desig is not None and str(raw_io_desig).strip():
            inquest.io_designation = str(raw_io_desig).strip()
        elif not inquest.io_designation:
            u_desig = user.get("designation") or user.get("role") or ""
            inquest.io_designation = transliterate_officer_designation_kn(u_desig)

        # Complainant & Source Context
        inc_comp = payload.get("complainant_name")
        if inc_comp and str(inc_comp).strip():
            inquest.complainant_name = str(inc_comp).strip()

        inc_letter = payload.get("complaint_letter_text") or payload.get("complaint_letter")
        if inc_letter and str(inc_letter).strip():
            inquest.complaint_letter_text = str(inc_letter).strip()

        # Transcript
        if "raw_transcript_text" in payload or "rawTranscriptText" in payload:
            raw_tr = payload.get("raw_transcript_text") if "raw_transcript_text" in payload else payload.get("rawTranscriptText")
            if raw_tr is not None:
                inquest.raw_transcript_text = str(raw_tr).replace("**", "").replace("*", "").strip()

        # Deceased details
        for field in ["deceased_name", "deceased_gender", "deceased_caste",
                       "deceased_father_husband", "deceased_address", "deceased_occupation"]:
            if field in payload:
                val = payload.get(field)
                if val is not None and str(val).strip():
                    setattr(inquest, field, str(val).strip())
                elif val is not None:
                    setattr(inquest, field, "")

        if "deceased_age" in payload:
            dec_age = payload.get("deceased_age")
            if dec_age is not None and str(dec_age).strip() != "":
                try:
                    inquest.deceased_age = int(dec_age)
                except (ValueError, TypeError):
                    pass
            else:
                inquest.deceased_age = None

        if "deceased_count" in payload:
            dec_count = payload.get("deceased_count")
            if dec_count is not None and str(dec_count).strip() != "":
                try:
                    inquest.deceased_count = int(dec_count)
                except (ValueError, TypeError):
                    pass

        # Form 145 data (JSONB — all 28 Q&A answers)
        form_data = payload.get("form_145_data")
        if form_data and isinstance(form_data, dict):
            existing = dict(inquest.form_145_data or {})
            for k, v in form_data.items():
                if v is not None:
                    existing[k] = v
            inquest.form_145_data = existing

        # Audio persistence — never nullify existing audio_path if new payload is empty
        clean_audio = payload.get("audio_path") or payload.get("cleaned_audio_path") or payload.get("audio_url")
        if clean_audio and isinstance(clean_audio, str) and not clean_audio.startswith("blob:"):
            inquest.audio_path = clean_audio
            if isinstance(inquest.form_145_data, dict):
                inquest.form_145_data["audio_url"] = clean_audio
        elif not inquest.audio_path and form_data and isinstance(form_data, dict) and form_data.get("audio_url"):
            inquest.audio_path = form_data.get("audio_url")

        if inquest.audio_path and not str(inquest.audio_path).startswith("blob:"):
            from app.core.audio_stream_service import upload_audio_to_gcs
            clean_ap_name = os.path.basename(str(inquest.audio_path).split("?")[0])
            for chk_d in [TEMP_DIR, STORAGE_INQUEST_DIR]:
                chk_f = os.path.join(chk_d, clean_ap_name)
                if os.path.exists(chk_f):
                    upload_audio_to_gcs(chk_f, clean_ap_name, subfolder="inquest", is_temp=False)
                    break

            from app.core.station_isolation import register_media_station_file
            st_id = user.get("station_id") or user.get("stationId") if user else None
            st_code = user.get("stationCode") or user.get("station_code") if user else None
            u_id = user.get("id") or user.get("user_id") or user.get("userId") if user else None
            await register_media_station_file(
                file_identifier=os.path.basename(inquest.audio_path),
                session=session,
                station_id=st_id,
                station_code=st_code,
                uploader_id=u_id,
                case_ref_no=inquest.case_ref_no
            )

        if payload.get("draft_step") or payload.get("draftStep"):
            inquest.draft_step = payload.get("draft_step") or payload.get("draftStep")
        elif not inquest.draft_step:
            inquest.draft_step = 1

        if payload.get("letter_language"):
            inquest.letter_language = payload.get("letter_language")

        if inquest.status != "finalized":
            if payload.get("status"):
                inquest.status = payload.get("status")
            elif not inquest.status:
                inquest.status = "draft"

        # Supporting Evidence
        if payload.get("supporting_documents") is not None:
            inquest.supporting_documents = payload.get("supporting_documents")
        elif payload.get("files") is not None:
            inquest.supporting_documents = payload.get("files")

        # Station ID resolution
        if not inquest.station_id:
            station_name = inquest.police_station_name or user.get("station")
            if station_name:
                st_res = await session.execute(
                    select(PoliceStation).where(
                        (PoliceStation.station_name == station_name) |
                        (PoliceStation.station_name.ilike(f"%{station_name}%"))
                    ).limit(1)
                )
                st_obj = st_res.scalars().first()
                if st_obj:
                    inquest.station_id = st_obj.station_id
                    if not inquest.district and st_obj.district:
                        inquest.district = resolve_district_kn(st_obj.district)
                    if not inquest.sub_division and st_obj.circle_sub_division:
                        inquest.sub_division = st_obj.circle_sub_division

        # IO user ID resolution
        if not inquest.io_id and user.get("user_id"):
            try:
                inquest.io_id = uuid.UUID(str(user["user_id"]))
            except Exception:
                pass

        # Panch witnesses
        panchas_data = payload.get("panchas")
        if panchas_data is not None and isinstance(panchas_data, list):
            valid_panchas = [
                p for p in panchas_data
                if isinstance(p, dict) and p.get("full_name") and str(p.get("full_name")).strip()
            ]
            if not valid_panchas:
                q1_text = (inquest.form_145_data or {}).get("q1") or (payload.get("form_145_data") or {}).get("q1")
                if q1_text and "ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ" not in str(q1_text):
                    parsed_from_q1 = parse_q1_panchas(str(q1_text))
                    if parsed_from_q1:
                        valid_panchas = [
                            p for p in parsed_from_q1
                            if isinstance(p, dict) and p.get("full_name") and str(p.get("full_name")).strip()
                        ]

            if valid_panchas:
                # Delete existing panchas and re-insert
                existing_panchas = await session.execute(
                    select(InquestPanch).where(InquestPanch.inquest_id == inquest.id)
                )
                for ep in existing_panchas.scalars().all():
                    await session.delete(ep)

                for idx, p_data in enumerate(valid_panchas):
                    raw_age = p_data.get("age")
                    clean_age = 0
                    if raw_age is not None and str(raw_age).strip():
                        try:
                            clean_age = int(str(raw_age).strip())
                        except (ValueError, TypeError):
                            clean_age = 0

                    panch = InquestPanch(
                        id=uuid.uuid4(),
                        inquest_id=inquest.id,
                        panch_order=p_data.get("panch_order", idx + 1),
                        full_name=str(p_data.get("full_name", "")).strip(),
                        father_name=str(p_data.get("father_name", "")).strip() if p_data.get("father_name") else None,
                        age=clean_age,
                        caste=str(p_data.get("caste", "")).strip() if p_data.get("caste") else None,
                        occupation=str(p_data.get("occupation", "")).strip() if p_data.get("occupation") else None,
                        address=str(p_data.get("address", "")).strip() if p_data.get("address") else "",
                        mobile_number=str(p_data.get("mobile_number", "")).strip() if p_data.get("mobile_number") else None,
                    )
                    session.add(panch)

        inquest.updated_at = now_ist_naive()

        await session.commit()
        await session.refresh(inquest)

        return {
            "status": "success",
            "id": str(inquest.id),
            "inquest_ref_no": inquest.inquest_ref_no,
            "draft_step": inquest.draft_step,
            "raw_transcript_text": inquest.raw_transcript_text,
            "audio_path": inquest.audio_path,
            "udr_number": inquest.udr_number,
            "crime_number": inquest.crime_number,
            "crime_year": inquest.crime_year,
            "police_station_name": inquest.police_station_name,
            "district": inquest.district,
            "sub_division": inquest.sub_division,
            "sections_of_law": inquest.sections_of_law,
            "inspection_date": inquest.inspection_date.isoformat() if inquest.inspection_date else None,
            "start_time": inquest.start_time.strftime("%I:%M %p") if inquest.start_time else None,
            "end_time": inquest.end_time.strftime("%I:%M %p") if inquest.end_time else None,
            "io_name": inquest.io_name,
            "io_designation": inquest.io_designation,
            "deceased_name": inquest.deceased_name,
            "deceased_gender": inquest.deceased_gender,
            "deceased_age": inquest.deceased_age,
            "deceased_caste": inquest.deceased_caste,
            "deceased_father_husband": inquest.deceased_father_husband,
            "deceased_address": inquest.deceased_address,
            "deceased_occupation": inquest.deceased_occupation,
            "deceased_count": inquest.deceased_count,
            "form_145_data": inquest.form_145_data or {},
            "message": "Inquest draft saved."
        }


# ═══════════════════════════════════════════════════════════════════════════════
# 8. GET /registry — Inquest Registry (Paginated, Filtered)
# ═══════════════════════════════════════════════════════════════════════════════
@router.get("/registry")
async def get_inquest_registry(
    request: Request,
    page: int = 1,
    page_size: int = 50,
    search: str = "",
    status: str = "",
    status_filter: str = "",
    nature_filter: str = ""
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
                    "finalized": 0,
                    "natural_accidental": 0,
                    "suspicious_homicidal": 0,
                    "drafts": 0,
                    "total": 0
                }
            }

        filters = []
        st_filter = build_station_query_filter(
            Inquest.station_id,
            Inquest.police_station_name,
            Inquest.inquest_ref_no,
            st_ctx
        )
        if st_filter is False:
            return {
                "records": [],
                "total": 0,
                "page": page,
                "page_size": page_size,
                "stats": {"finalized": 0, "natural_accidental": 0, "suspicious_homicidal": 0, "drafts": 0, "total": 0}
            }
        elif st_filter is not None:
            filters.append(st_filter)

        if effective_status and effective_status.lower() != "all":
            filters.append(func.lower(Inquest.status) == effective_status.lower())

        if search:
            search_term = f"%{search}%"
            filters.append(
                or_(
                    Inquest.crime_number.ilike(search_term),
                    Inquest.inquest_ref_no.ilike(search_term),
                    Inquest.deceased_name.ilike(search_term),
                    Inquest.io_name.ilike(search_term),
                    Inquest.police_station_name.ilike(search_term),
                    Inquest.udr_number.ilike(search_term)
                )
            )

        # Count total
        count_q = select(func.count(Inquest.id))
        if filters:
            count_q = count_q.where(and_(*filters))
        total_count = (await session.execute(count_q)).scalar() or 0

        # Paginated query
        offset = (page - 1) * page_size
        query = (
            select(Inquest)
            .options(selectinload(Inquest.panchas))
        )
        if filters:
            query = query.where(and_(*filters))
        query = query.order_by(desc(Inquest.updated_at)).offset(offset).limit(page_size)

        result = await session.execute(query)
        records = result.scalars().all()

        # Stats counters scoped strictly to current station
        stats_base = [st_filter] if (st_filter is not None and st_filter is not False) else []

        finalized_count = (await session.execute(
            select(func.count(Inquest.id)).where(
                Inquest.status == "finalized", *stats_base
            )
        )).scalar() or 0

        draft_count = (await session.execute(
            select(func.count(Inquest.id)).where(
                Inquest.status == "draft", *stats_base
            )
        )).scalar() or 0

        homicide_count = (await session.execute(
            select(func.count(Inquest.id)).where(
                Inquest.status == "finalized",
                or_(
                    Inquest.sections_of_law.ilike("%103%"),
                    Inquest.sections_of_law.ilike("%302%"),
                    Inquest.sections_of_law.ilike("%304%"),
                    Inquest.sections_of_law.ilike("%murder%"),
                    Inquest.sections_of_law.ilike("%ಕೊಲೆ%")
                ),
                *stats_base
            )
        )).scalar() or 0

        natural_count = max(0, finalized_count - homicide_count)

        items = []
        for r in records:
            panchas_list = []
            for pc in (r.panchas or []):
                panchas_list.append({
                    "panch_order": pc.panch_order,
                    "full_name": pc.full_name,
                    "age": pc.age,
                    "caste": pc.caste,
                    "occupation": pc.occupation,
                    "address": pc.address,
                    "mobile_number": pc.mobile_number
                })

            sec_str = (r.sections_of_law or "").lower()
            q16_val = str((r.form_145_data or {}).get("q16") or "").lower()
            is_hom = (
                any(k in sec_str for k in ["103", "302", "304", "murder", "ಕೊಲೆ"]) or
                any(k in q16_val for k in ["ಕೊಲೆ", "homicide", "murder", "suspicious", "ಶಂಕಾಸ್ಪದ"])
            )

            # Nature filter application
            if nature_filter == "suspicious_homicidal" and not is_hom:
                continue
            if nature_filter == "natural_accidental" and is_hom:
                continue

            items.append({
                "id": str(r.id),
                "inquest_ref_no": r.inquest_ref_no,
                "case_ref_no": r.case_ref_no,
                "crime_number": r.crime_number,
                "crime_year": r.crime_year,
                "udr_number": r.udr_number,
                "police_station_name": r.police_station_name,
                "district": r.district,
                "sub_division": r.sub_division,
                "sections_of_law": r.sections_of_law,
                "deceased_name": r.deceased_name,
                "deceased_gender": r.deceased_gender,
                "deceased_age": r.deceased_age,
                "deceased_father_husband": r.deceased_father_husband,
                "deceased_caste": r.deceased_caste,
                "deceased_occupation": r.deceased_occupation,
                "deceased_address": r.deceased_address,
                "deceased_count": r.deceased_count,
                "complainant_name": r.complainant_name,
                "inspection_date": r.inspection_date.isoformat() if r.inspection_date else None,
                "start_time": r.start_time.strftime("%I:%M %p") if r.start_time else None,
                "end_time": r.end_time.strftime("%I:%M %p") if r.end_time else None,
                "io_name": r.io_name,
                "io_designation": r.io_designation,
                "status": r.status,
                "draft_step": r.draft_step,
                "letter_language": r.letter_language,
                "created_at": r.created_at.isoformat() if r.created_at else None,
                "updated_at": r.updated_at.isoformat() if r.updated_at else None,
                "panchas": panchas_list,
                "form_145_data": r.form_145_data or {},
                "supporting_documents": r.supporting_documents or [],
                "audio_path": r.audio_path,
                "is_homicide": is_hom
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
                "natural_accidental": natural_count,
                "suspicious_homicidal": homicide_count,
                "drafts": draft_count,
                "total": total_count
            }
        }


# ═══════════════════════════════════════════════════════════════════════════════
# 9. POST /finalize — Finalize Inquest Report
# ═══════════════════════════════════════════════════════════════════════════════
@router.post("/finalize")
async def finalize_inquest(request: Request, payload: Dict[str, Any]):
    user = get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required")

    inquest_id_raw = payload.get("id") or payload.get("inquest_id")
    if not inquest_id_raw:
        raise HTTPException(status_code=400, detail="id is required")

    try:
        inquest_id = uuid.UUID(str(inquest_id_raw))
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid inquest ID")

    async with AsyncSessionLocal() as session:
        res = await session.execute(select(Inquest).where(Inquest.id == inquest_id))
        inquest = res.scalar_one_or_none()
        if not inquest:
            raise HTTPException(status_code=404, detail="Inquest record not found")

        # Station tenancy check (BUG-06 IDOR fix & P1-02)
        if not await verify_inquest_station_access(user, inquest, session):
            raise HTTPException(status_code=403, detail="Permission Denied: Cross-station inquest finalization is forbidden.")

        # Idempotent check: if already finalized with ref number, return directly
        if inquest.status == "finalized" and inquest.inquest_ref_no:
            return {
                "status": "success",
                "inquest_ref_no": inquest.inquest_ref_no,
                "id": str(inquest.id),
                "message": f"Inquest report finalized: {inquest.inquest_ref_no}"
            }

        # Promote audio from TEMP_DIR to STORAGE_INQUEST_DIR for permanent storage
        raw_audio = inquest.audio_path or (inquest.form_145_data or {}).get("audio_url")
        if raw_audio and not str(raw_audio).startswith("blob:"):
            clean_name = os.path.basename(str(raw_audio).split("?")[0])
            base_no_ext, ext = os.path.splitext(clean_name)
            mp3_name = f"{base_no_ext}.mp3" if ext.lower() == ".wav" else clean_name
            temp_mp3 = os.path.join(TEMP_DIR, mp3_name)
            temp_wav = os.path.join(TEMP_DIR, clean_name)
            perm_mp3 = os.path.join(STORAGE_INQUEST_DIR, mp3_name)

            # Check alias variations in TEMP_DIR and STORAGE_INQUEST_DIR
            alias_candidates = [temp_mp3, perm_mp3, temp_wav]
            stem = base_no_ext
            for pfx in ["inq_direct_", "INQUEST_DIRECT_", "INQUEST_ORIGINAL_"]:
                if stem.startswith(pfx):
                    uuid_part = stem[len(pfx):]
                    alias_candidates.extend([
                        os.path.join(TEMP_DIR, f"inq_direct_{uuid_part}.mp3"),
                        os.path.join(TEMP_DIR, f"inq_direct_{uuid_part}.webm"),
                        os.path.join(TEMP_DIR, f"inq_direct_{uuid_part}.wav"),
                        os.path.join(STORAGE_INQUEST_DIR, f"inq_direct_{uuid_part}.mp3"),
                        os.path.join(STORAGE_INQUEST_DIR, f"inq_direct_{uuid_part}.webm"),
                        os.path.join(STORAGE_INQUEST_DIR, f"inq_direct_{uuid_part}.wav"),
                        os.path.join(STORAGE_INQUEST_DIR, f"INQUEST_DIRECT_{uuid_part}.mp3"),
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
                inquest.audio_path = f"/api/v1/inquest/audio/{mp3_name}"
                from app.core.audio_stream_service import upload_audio_to_gcs
                upload_audio_to_gcs(perm_mp3, mp3_name, subfolder="inquest", is_temp=False)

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

        # Concurrency-safe reference number allocation scoped to station tenancy
        crime_no = inquest.crime_number or "0"
        crime_yr = inquest.crime_year or datetime.now().year
        st_condition = (Inquest.station_id == inquest.station_id) if inquest.station_id else (
            (Inquest.police_station_name == inquest.police_station_name) if inquest.police_station_name else True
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
                        "Non-PostgreSQL dialect '%s' encountered during inquest finalization in production",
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
                "Failed to identify database dialect for inquest concurrency lock: %s",
                dialect_err,
                exc_info=True
            )
            await session.rollback()
            raise HTTPException(
                status_code=500,
                detail="Database configuration error: unable to establish secure transaction context."
            )

        lock_station_key = str(inquest.station_id or inquest.police_station_name or "global")
        lock_identifier = f"inquest_finalization:{lock_station_key}:{crime_no}:{crime_yr}"

        ref_no = None
        max_attempts = 5
        for attempt in range(max_attempts):
            # Reacquire PostgreSQL transaction-level advisory lock on every attempt/transaction (fail-safe)
            if is_postgres:
                try:
                    await session.execute(
                        text("SELECT pg_advisory_xact_lock(hashtext(:lock_id))"),
                        {"lock_id": lock_identifier}
                    )
                except Exception as lock_err:
                    logger.error(
                        "Failed to acquire PostgreSQL advisory transaction lock for inquest finalization: %s",
                        lock_err,
                        extra={
                            "inquest_id": str(inquest_id),
                            "lock_identifier": lock_identifier,
                            "attempt": attempt,
                        },
                        exc_info=True
                    )
                    await session.rollback()
                    inquest.inquest_ref_no = None
                    inquest.status = "draft"
                    raise HTTPException(
                        status_code=500,
                        detail="Unable to secure lock for inquest finalization. Please retry."
                    )
            count_result = await session.execute(
                select(func.count(Inquest.id)).where(
                    Inquest.crime_number == crime_no,
                    Inquest.crime_year == crime_yr,
                    st_condition,
                    Inquest.status == "finalized"
                )
            )
            existing_count = count_result.scalar() or 0
            seq = existing_count + 1
            candidate_ref = f"INQ/{crime_no}/{crime_yr}/{seq}"
            while True:
                existing_chk = await session.execute(
                    select(Inquest.id).where(
                        st_condition,
                        Inquest.inquest_ref_no == candidate_ref
                    )
                )
                if not existing_chk.scalar_one_or_none():
                    break
                seq += 1
                candidate_ref = f"INQ/{crime_no}/{crime_yr}/{seq}"

            ref_no = candidate_ref
            inquest.inquest_ref_no = ref_no
            inquest.status = "finalized"
            inquest.draft_step = 6
            inquest.updated_at = now_ist_naive()

            try:
                await session.commit()
                await session.refresh(inquest)
                break
            except IntegrityError:
                await session.rollback()
                inquest.inquest_ref_no = None
                inquest.status = "draft"
                inquest.draft_step = 5
                if attempt == max_attempts - 1:
                    logger.error(
                        "Inquest finalization failed after max retries due to reference collision",
                        extra={"inquest_id": str(inquest_id), "ref_no": ref_no}
                    )
                    raise HTTPException(
                        status_code=409,
                        detail="Conflict: Concurrent finalization detected. Please retry finalization."
                    )
                res = await session.execute(select(Inquest).where(Inquest.id == inquest_id))
                inquest = res.scalar_one_or_none()
                if not inquest:
                    raise HTTPException(status_code=404, detail="Inquest record not found")
                if inquest.status == "finalized" and inquest.inquest_ref_no:
                    return {
                        "status": "success",
                        "inquest_ref_no": inquest.inquest_ref_no,
                        "id": str(inquest.id),
                        "message": f"Inquest report finalized: {inquest.inquest_ref_no}"
                    }
                await asyncio.sleep(0.05 * (attempt + 1))

        return {
            "status": "success",
            "inquest_ref_no": ref_no,
            "id": str(inquest.id),
            "message": f"Inquest report finalized: {ref_no}"
        }


# ═══════════════════════════════════════════════════════════════════════════════
# 10. GET /{id}/pdf & /pdf/{id} — Generate & Stream Form 145 PDF
# ═══════════════════════════════════════════════════════════════════════════════
@router.get("/{id}/pdf")
@router.get("/pdf/{id}")
async def stream_inquest_pdf(id: str, request: Request):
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
        inquest = await _resolve_inquest_record(id_clean, session, user, load_panchas=True)
        if not inquest:
            raise HTTPException(status_code=404, detail="Inquest record not found")

        # Station tenancy authorization check (BUG-03)
        if not await verify_inquest_station_access(user, inquest, session):
            raise HTTPException(status_code=403, detail="Permission Denied: Cross-station access forbidden")

        # Build PDF payload
        panchas_list = []
        for pc in (inquest.panchas or []):
            panchas_list.append({
                "panch_order": pc.panch_order,
                "full_name": pc.full_name,
                "father_name": pc.father_name,
                "age": pc.age,
                "caste": pc.caste,
                "occupation": pc.occupation,
                "address": pc.address,
                "mobile_number": pc.mobile_number
            })

        # Resolve district if empty on inquest record
        effective_district = inquest.district or ""
        if not effective_district:
            if inquest.station_id:
                st_res = await session.execute(select(PoliceStation).where(PoliceStation.station_id == inquest.station_id))
                st_obj = st_res.scalar_one_or_none()
                if st_obj and st_obj.district:
                    effective_district = st_obj.district
            elif inquest.police_station_name:
                st_res = await session.execute(
                    select(PoliceStation).where(
                        (PoliceStation.station_name == inquest.police_station_name) |
                        (PoliceStation.station_name.ilike(f"%{inquest.police_station_name}%"))
                    ).limit(1)
                )
                st_obj = st_res.scalars().first()
                if st_obj and st_obj.district:
                    effective_district = st_obj.district
            if not effective_district and user:
                effective_district = user.get("districtKn") or user.get("district") or ""
        
        dist_en, dist_kn, header_dist_kn, header_dist_en = resolve_district_details(effective_district)

        pdf_data = {
            "type": "inquest",
            "data": {
                "crime_number": inquest.crime_number,
                "crime_year": inquest.crime_year,
                "udr_number": inquest.udr_number,
                "police_station_name": inquest.police_station_name,
                "district": dist_kn or effective_district,
                "district_en": dist_en,
                "district_kn": dist_kn,
                "header_district_kn": header_dist_kn,
                "header_district_en": header_dist_en,
                "sub_division": inquest.sub_division or "",
                "sections_of_law": inquest.sections_of_law,
                "inspection_date": inquest.inspection_date.strftime("%d-%m-%Y") if inquest.inspection_date else "",
                "start_time": inquest.start_time.strftime("%I:%M %p") if inquest.start_time else "",
                "end_time": inquest.end_time.strftime("%I:%M %p") if inquest.end_time else "",
                "io_name": inquest.io_name or "",
                "io_designation": inquest.io_designation or "",
                "inquest_ref_no": inquest.inquest_ref_no or "",
                "letter_language": inquest.letter_language or "kn",
                "deceased_name": inquest.deceased_name or "",
                "deceased_gender": inquest.deceased_gender or "",
                "deceased_age": inquest.deceased_age,
                "deceased_caste": inquest.deceased_caste or "",
                "deceased_father_husband": inquest.deceased_father_husband or "",
                "deceased_address": inquest.deceased_address or "",
                "deceased_occupation": inquest.deceased_occupation or "",
                "deceased_count": inquest.deceased_count or 1,
                "form_145_data": inquest.form_145_data or {},
                "panchas": panchas_list,
                "status": inquest.status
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

            return StreamingResponse(
                iter([resp.content]),
                media_type="application/pdf",
                headers={
                    "Content-Disposition": f'inline; filename="Inquest_{inquest.crime_number}_{inquest.crime_year}.pdf"',
                    "Cache-Control": "no-cache"
                }
            )
    except httpx.ConnectError:
        raise HTTPException(status_code=503, detail="PDF service unavailable")
    except Exception as e:
        logger.error(f"PDF generation error: {e}", exc_info=True)
        raise HTTPException(status_code=502, detail="Inquest PDF rendering microservice temporarily unavailable. Please retry.")


# ═══════════════════════════════════════════════════════════════════════════════
# 11. GET /{id} — Get Single Inquest Record
# ═══════════════════════════════════════════════════════════════════════════════
@router.get("/{id}")
async def get_inquest_record(request: Request, id: str):
    user = get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required")

    rec_id = None
    try:
        rec_id = uuid.UUID(id)
    except Exception:
        pass

    async with AsyncSessionLocal() as session:
        r = await _resolve_inquest_record(id, session, user, load_panchas=True)
        if not r:
            raise HTTPException(status_code=404, detail="Inquest record not found")

        # Station tenancy authorization check (BUG-06 IDOR fix)
        if not await verify_inquest_station_access(user, r, session):
            raise HTTPException(status_code=403, detail="Permission Denied: Cross-station inquest lookup is forbidden.")

        panchas_list = []
        for pc in (r.panchas or []):
            if pc.full_name and str(pc.full_name).strip():
                panchas_list.append({
                    "panch_order": pc.panch_order,
                    "full_name": pc.full_name,
                    "father_name": pc.father_name,
                    "age": pc.age,
                    "caste": pc.caste,
                    "occupation": pc.occupation,
                    "address": pc.address,
                    "mobile_number": pc.mobile_number
                })

        # Auto-heal panchas if missing in DB but Q1 was extracted by AI
        if not panchas_list:
            q1_text = (r.form_145_data or {}).get("q1")
            if q1_text and "ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ" not in str(q1_text):
                parsed = parse_q1_panchas(str(q1_text))
                if parsed:
                    for p_data in parsed:
                        if p_data.get("full_name"):
                            panch = InquestPanch(
                                id=uuid.uuid4(),
                                inquest_id=r.id,
                                panch_order=p_data.get("panch_order", len(panchas_list) + 1),
                                full_name=str(p_data.get("full_name", "")).strip(),
                                father_name=str(p_data.get("father_name", "")).strip() if p_data.get("father_name") else None,
                                age=int(p_data.get("age", 0)) if p_data.get("age") else 0,
                                caste=str(p_data.get("caste", "")).strip() if p_data.get("caste") else None,
                                occupation=str(p_data.get("occupation", "")).strip() if p_data.get("occupation") else None,
                                address=str(p_data.get("address", "")).strip() if p_data.get("address") else "",
                                mobile_number=str(p_data.get("mobile_number", "")).strip() if p_data.get("mobile_number") else None,
                            )
                            session.add(panch)
                            panchas_list.append(p_data)
                    await session.commit()

        effective_dist = r.district or ""
        if not effective_dist:
            if r.station_id:
                st_res = await session.execute(select(PoliceStation).where(PoliceStation.station_id == r.station_id))
                st_obj = st_res.scalar_one_or_none()
                if st_obj and st_obj.district:
                    effective_dist = st_obj.district
            elif r.police_station_name:
                st_res = await session.execute(
                    select(PoliceStation).where(
                        (PoliceStation.station_name == r.police_station_name) |
                        (PoliceStation.station_name.ilike(f"%{r.police_station_name}%"))
                    ).limit(1)
                )
                st_obj = st_res.scalars().first()
                if st_obj and st_obj.district:
                    effective_dist = st_obj.district
            if not effective_dist and user:
                effective_dist = user.get("districtKn") or user.get("district") or ""
        effective_dist = resolve_district_kn(effective_dist)

        return {
            "id": str(r.id),
            "inquest_ref_no": r.inquest_ref_no,
            "case_ref_no": r.case_ref_no,
            "crime_number": r.crime_number,
            "crime_year": r.crime_year,
            "udr_number": r.udr_number,
            "police_station_name": r.police_station_name,
            "district": effective_dist,
            "sub_division": r.sub_division,
            "sections_of_law": r.sections_of_law,
            "inspection_date": r.inspection_date.isoformat() if r.inspection_date else None,
            "start_time": r.start_time.strftime("%I:%M %p") if r.start_time else None,
            "end_time": r.end_time.strftime("%I:%M %p") if r.end_time else None,
            "io_name": r.io_name,
            "io_designation": r.io_designation,
            "deceased_name": r.deceased_name,
            "deceased_gender": r.deceased_gender,
            "deceased_age": r.deceased_age,
            "deceased_caste": r.deceased_caste,
            "deceased_father_husband": r.deceased_father_husband,
            "deceased_address": r.deceased_address,
            "deceased_occupation": r.deceased_occupation,
            "deceased_count": r.deceased_count,
            "complainant_name": r.complainant_name,
            "raw_transcript_text": r.raw_transcript_text,
            "audio_path": r.audio_path,
            "form_145_data": r.form_145_data or {},
            "status": r.status,
            "draft_step": r.draft_step,
            "letter_language": r.letter_language,
            "supporting_documents": r.supporting_documents or [],
            "panchas": panchas_list,
            "created_at": r.created_at.isoformat() if r.created_at else None,
            "updated_at": r.updated_at.isoformat() if r.updated_at else None
        }


# ═══════════════════════════════════════════════════════════════════════════════
# 12. DELETE /{id:path} — Delete Inquest Record (by UUID or Reference No)
# ═══════════════════════════════════════════════════════════════════════════════
@router.delete("/{id:path}")
async def delete_inquest_record(request: Request, id: str):
    user = get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required")
    from app.api.v1.auth_cases import _is_senior
    if not _is_senior(user):
        raise HTTPException(
            status_code=403,
            detail="Permission Denied: Only Senior Officers (Sub-Inspector, Inspector, SHO) can delete Inquest records."
        )

    rec_id = None
    try:
        rec_id = uuid.UUID(id.strip())
    except Exception:
        pass

    async with AsyncSessionLocal() as session:
        inquest = await _resolve_inquest_record(id.strip(), session, user, load_panchas=False)
        if not inquest:
            raise HTTPException(status_code=404, detail="Inquest record not found")

        # Station isolation: officers/admins can only delete records from their own station
        if not await verify_inquest_station_access(user, inquest, session):
            raise HTTPException(status_code=403, detail="Permission Denied: Cross-station deletion is forbidden.")

        # Statutory immutability: Finalized statutory records cannot be deleted under BNSS / Police Act
        if (inquest.status or "").strip().lower() == "finalized":
            raise HTTPException(
                status_code=403,
                detail="Statutory Prohibition: Finalized Inquest reports cannot be deleted under BNSS / Police Act."
            )

        await session.delete(inquest)
        await session.commit()

        return {"status": "success", "message": "Inquest record deleted successfully"}
