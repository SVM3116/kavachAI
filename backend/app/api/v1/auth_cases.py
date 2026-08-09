import os
import re
import time
import json
import uuid
import io
import logging
import httpx
from datetime import datetime, timezone
import urllib.parse

logger = logging.getLogger("kavachai.auth_cases")

from app.core.timezone import format_ist, format_ist_date, format_ist_stamp, now_ist, now_ist_naive, now_display, format_display, format_display_date

from fastapi import APIRouter, HTTPException, Request, File, UploadFile, Form
from fastapi.responses import FileResponse, StreamingResponse
from pydantic import BaseModel
from typing import Optional

try:
    from sqlalchemy import select, func, delete, and_
    from app.core.database import AsyncSessionLocal
    from app.models.models import PoliceStation, User, Complaint, RolePermission, ComplaintEditHistory, ComplaintEditGrant, CaseEditGrant, DashboardStatistics
    from app.core.reference_generator import generate_official_complaint_number
    HAS_DB = True
except ImportError:
    HAS_DB = False

from app.core.config import settings
from app.core.storage import StorageManager

router = APIRouter(tags=["Authentication & Case Management"])




def get_current_user_from_req(request: Request) -> Optional[dict]:
    auth_header = request.headers.get("Authorization")
    token = None
    if auth_header and auth_header.startswith("Bearer "):
        token = auth_header.split(" ")[1]
    else:
        token = request.query_params.get("token")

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

async def find_complaint_by_ref(session, ref_no: str):
    """Flexible lookup for Complaint by reference number supporting prefix/suffix matching."""
    if not ref_no:
        return None
    decoded = urllib.parse.unquote(urllib.parse.unquote(str(ref_no))).strip()
    # 1. Exact match
    res = await session.execute(select(Complaint).where(Complaint.complaint_reference_number == decoded))
    c = res.scalar_one_or_none()
    if c:
        return c

    # 2. Case-insensitive exact match
    res = await session.execute(select(Complaint).where(func.lower(Complaint.complaint_reference_number) == decoded.lower()))
    c = res.scalar_one_or_none()
    if c:
        return c
    
    # 3. Alt station code variation (e.g. BGM-UDY-001 vs BGM-UDY)
    alt_ref = None
    if "BGM-UDY-001" in decoded:
        alt_ref = decoded.replace("BGM-UDY-001", "BGM-UDY")
    elif "BGM-UDY/" in decoded:
        alt_ref = decoded.replace("BGM-UDY/", "BGM-UDY-001/")
    
    if alt_ref:
        res = await session.execute(select(Complaint).where(Complaint.complaint_reference_number == alt_ref))
        c = res.scalar_one_or_none()
        if c:
            return c
            
    # 4. Suffix match for reference numbers (e.g. /2026/000001)
    if "/" in decoded:
        parts = decoded.rsplit("/", 2)
        if len(parts) >= 2:
            suffix = f"/{parts[-2]}/{parts[-1]}"
            res = await session.execute(select(Complaint).where(Complaint.complaint_reference_number.ilike(f"%{suffix}")))
            c = res.scalar_one_or_none()
            if c:
                return c
    return None

async def resolve_receiving_officer_id(session, user_dict: dict = None, payload_dict: dict = None) -> Optional[uuid.UUID]:
    """Dynamically resolves the receiving officer's UUID from JWT user or payload badge/name."""
    if user_dict:
        uid_str = user_dict.get("id") or user_dict.get("sub") or user_dict.get("user_id")
        if uid_str:
            try:
                return uuid.UUID(str(uid_str))
            except Exception:
                pass
    badge = (user_dict.get("kgidNumber") if user_dict else None) or (user_dict.get("kgidNumber") if user_dict else None) or (payload_dict.get("receivingOfficerKgid") if payload_dict else None)
    if badge:
        res = await session.execute(select(User).where((User.kgid_number == badge) | (User.email == badge)))
        u = res.scalar_one_or_none()
        if u:
            return u.user_id
    name = (user_dict.get("name") if user_dict else None) or (payload_dict.get("receivingOfficer") if payload_dict else None)
    if name:
        res = await session.execute(select(User).where(User.full_name == name))
        u = res.scalar_one_or_none()
        if u:
            return u.user_id
    return None

class LoginPayload(BaseModel):

    kgidNumber: str
    password: str

@router.post("/api/auth/login")
async def api_login(payload: LoginPayload):
    if HAS_DB:
        try:
            from app.core.security import verify_password, create_access_token, hash_password
            async with AsyncSessionLocal() as session:
                res = await session.execute(
                    select(User).where(
                        (User.kgid_number == payload.kgidNumber) | 
                        (User.email == payload.kgidNumber)
                    )
                )
                user = res.scalar_one_or_none()
                if user:
                    # verify_password handles both bcrypt (new) and legacy SHA-256 (migration)
                    if verify_password(payload.password, user.password_hash):
                        # Transparent migration: if password is still stored as SHA-256, re-hash with bcrypt
                        if not user.password_hash.startswith(("$2b$", "$2a$", "$2y$")):
                            user.password_hash = hash_password(payload.password)
                            await session.commit()

                        st_name = ""
                        st_code = ""
                        st_district = ""
                        if user.station_id:
                            st_res = await session.execute(select(PoliceStation).where(PoliceStation.station_id == user.station_id))
                            st_obj = st_res.scalar_one_or_none()
                            if st_obj:
                                st_name = st_obj.station_name
                                st_code = st_obj.station_code
                                st_district = st_obj.district

                        user_payload = {
                            "id": str(user.user_id),
                            "user_id": str(user.user_id),
                            "name": user.full_name,
                            "nameKn": user.full_name,
                            "kgidNumber": user.kgid_number,
                            "role": user.role,
                            "designation": user.designation,
                            "designationKn": user.designation,
                            "email": user.email or "",
                            "mobileNumber": user.mobile_number or "",
                            "isEmailVerified": user.is_email_verified if user.is_email_verified is not None else False,
                            "isMobileVerified": user.is_mobile_verified if user.is_mobile_verified is not None else False,
                            "station": st_name,
                            "stationKn": st_name,
                            "stationCode": st_code,
                            "district": st_district,
                            "districtKn": st_district
                        }
                        # Enforce Inactive Account Governance: Officer accounts require dual verification before login token is granted
                        if user.role != "developer" and (not user.is_email_verified or not user.is_mobile_verified):
                            return {
                                "status": "requires_verification",
                                "user": user_payload,
                                "message": "Account activation required via Email and Mobile OTP verification."
                            }

                        token = create_access_token(str(user.user_id), user_payload, settings.SECRET_KEY)
                        return {"status": "success", "token": token, "user": user_payload}


        except Exception as e:
            logger.error("Auth error", exc_info=True)

    raise HTTPException(status_code=401, detail="Invalid KGID Number or Password")


@router.get("/api/auth/me")
async def api_me(request: Request):
    user = get_current_user_from_req(request)
    if not user:
        raise HTTPException(status_code=401, detail="Unauthorized")
    return {"status": "success", "user": user}


@router.post("/api/auth/logout")
async def api_logout(request: Request):
    user = get_current_user_from_req(request)
    return {"status": "success", "message": "Logged out successfully."}


@router.get("/api/cases")
async def api_get_cases(request: Request):
    user = get_current_user_from_req(request)
    if HAS_DB:
        try:
            async with AsyncSessionLocal() as session:
                stmt = select(Complaint).order_by(Complaint.created_at.desc())
                
                # Filter by officer station_id if not developer
                if user and user.get("role") != "developer" and user.get("stationCode"):
                    st_code = user["stationCode"]
                    st_res = await session.execute(
                        select(PoliceStation).where(
                            (PoliceStation.station_code == st_code) | 
                            (PoliceStation.station_code.startswith(st_code))
                        )
                    )
                    st_obj = st_res.scalars().first()
                    if st_obj:
                        stmt = select(Complaint).where(Complaint.police_station_id == st_obj.station_id).order_by(Complaint.created_at.desc())
                        
                res = await session.execute(stmt)
                complaints = res.scalars().all()
                case_list = []
                for c in complaints:
                    st_code = user.get("stationCode", "") if user else ""
                    st_name = ""
                    st_district = ""
                    if c.police_station_id:
                        st_res2 = await session.execute(select(PoliceStation).where(PoliceStation.station_id == c.police_station_id))
                        st_obj2 = st_res2.scalar_one_or_none()
                        if st_obj2:
                            st_code = st_obj2.station_code
                            st_name = st_obj2.station_name or ""
                            st_district = st_obj2.district or ""

                    # Fetch officer details dynamically
                    off_name = ""
                    off_badge = ""
                    off_desig = ""
                    if c.receiving_officer_id:
                        off_res = await session.execute(select(User).where(User.user_id == c.receiving_officer_id))
                        off_obj = off_res.scalar_one_or_none()
                        if off_obj:
                            off_name = off_obj.full_name or ""
                            off_badge = off_obj.kgid_number or ""
                            off_desig = off_obj.designation or ""

                    if not off_name:
                        off_name = "Station Duty Officer"
                        off_badge = "N/A"
                        off_desig = "Duty Officer"

                    # Deduplicate supporting_documents by (name, size)
                    raw_files = c.supporting_documents or []
                    seen_keys = set()
                    deduped_files = []
                    for f in raw_files:
                        if isinstance(f, dict):
                            key = (f.get("name", ""), f.get("size", 0))
                        else:
                            key = str(f)
                        if key not in seen_keys:
                            seen_keys.add(key)
                            deduped_files.append(f)

                    # Fetch last edit info for this complaint
                    last_edit_name  = ""
                    last_edit_badge = ""
                    last_edit_at    = ""
                    last_edit_reason = ""
                    try:
                        le_res = await session.execute(
                            select(ComplaintEditHistory, User)
                            .outerjoin(User, ComplaintEditHistory.edited_by_user_id == User.user_id)
                            .where(ComplaintEditHistory.complaint_id == c.complaint_id)
                            .order_by(ComplaintEditHistory.edited_at.desc())
                            .limit(1)
                        )
                        le_row = le_res.first()
                        if le_row:
                            le, u = le_row
                            last_edit_name   = u.full_name if u else "Officer"
                            last_edit_badge  = u.kgid_number if u else ""
                            last_edit_at     = format_ist(le.edited_at) if le.edited_at else ""
                            last_edit_reason = le.edit_reason or ""
                    except Exception:
                        pass

                    case_list.append({
                        "complaintReferenceNumber": c.complaint_reference_number,
                        "caseRefNo": c.complaint_reference_number,
                        "complainantName": c.complainant_name or "",
                        "fatherOrHusbandName": c.father_or_husband_name or "",
                        "age": c.age or "",
                        "gender": c.gender or "",
                        "address": c.residential_address or "",
                        "mobileNumber": c.mobile_number or "",
                        "aadhaarNumber": c.identification_details or "",
                        # Sanitize: strip time if stored as "2026-07-25 16:30" — date input needs "yyyy-MM-dd" only
                        "incidentDate":  ((c.incident_date or "").split(" ")[0].split("T")[0]).strip(),
                        "incidentTime":  c.incident_time or "",
                        "incidentDateTime": f"{((c.incident_date or '').split(' ')[0].split('T')[0]).strip()} {c.incident_time or ''}".strip(),
                        "incidentLocation": c.incident_location or "",
                        "incidentNature": c.nature_of_incident or "",
                        "incidentDescription": c.incident_description or "",
                        "dateOfComplaint": format_display(c.received_on) if c.received_on else now_display(),
                        "status": c.complaint_status,
                        "draftStep": c.draft_step or 1,
                        "cleanedAudioPath": c.cleaned_audio_path or "",
                        "rawTranscriptText": c.raw_transcript_text or "",
                        "formalComplaintLetter": c.formal_complaint_letter or "",
                        "complaintLetter": c.formal_complaint_letter or "",
                        "letterLanguage": getattr(c, "letter_language", None) or "kn",
                        "letter_language": getattr(c, "letter_language", None) or "kn",
                        "files": deduped_files,
                        "stationCode": st_code,
                        "stationName": st_name,
                        "stationNameKn": st_name,
                        "district": st_district,
                        "districtKn": st_district,
                        "receivingOfficer": off_name,
                        "receivingOfficerKgid": off_badge,
                        "receivingOfficerDesignation": off_desig,
                        "receivingOfficerKn": off_name,
                        "receivingOfficerDesignationKn": off_desig,
                        "jurisdictionConfirmed": getattr(c, "jurisdiction_details", "") or "",
                        "lastEditedByName": last_edit_name,
                        "lastEditedByKgid": last_edit_badge,
                        "lastEditedAt": last_edit_at,
                        "lastEditedReason": last_edit_reason,
                        "hasEdits": bool(last_edit_name),
                    })


                return {"status": "success", "cases": case_list}

        except Exception as e:
            logger.error("Cases fetch error", exc_info=True)
            raise HTTPException(status_code=500, detail=f"Failed to fetch cases: {str(e)}")


@router.post("/api/cases/draft")
async def api_save_draft(request: Request):

    """Saves or updates progressive draft complaint in PostgreSQL with draft_step."""
    user = get_current_user_from_req(request)
    if not user:
        raise HTTPException(status_code=401, detail="Unauthorized")
        
    content_type = request.headers.get("content-type", "")
    payload = {}
    supporting_docs_from_form = []

    if "multipart/form-data" in content_type:
        try:
            form_data = await request.form()
            raw_json = form_data.get("draftData")
            if raw_json:
                payload = json.loads(raw_json)
            
            evidence_files = form_data.getlist("evidenceFiles")
            if evidence_files:
                for ef in evidence_files:
                    if hasattr(ef, "read") and hasattr(ef, "filename") and ef.filename:
                        ef_bytes = await ef.read()
                        if ef_bytes:
                            fname = ef.filename
                            ext = os.path.splitext(fname)[1].lstrip(".").lower() or "bin"
                            subfolder = "documents"
                            if ext in ["jpg", "jpeg", "png", "webp", "gif", "bmp"]:
                                subfolder = "images"
                            elif ext in ["mp4", "mkv", "avi", "mov", "webm"]:
                                subfolder = "videos"
                            elif ext in ["mp3", "wav", "m4a", "aac", "ogg"]:
                                subfolder = "audio"

                            saved_uri = StorageManager.save_file(ef_bytes, subfolder=subfolder, extension=ext)
                            if saved_uri:
                                supporting_docs_from_form.append({
                                    "name": fname,
                                    "uri": saved_uri,
                                    "url": saved_uri,
                                    "category": subfolder,
                                    "type": subfolder,
                                    "size": len(ef_bytes)
                                })
        except Exception as err:
            logger.error("Error parsing multipart draft payload", exc_info=True)
            payload = {}
    else:
        try:
            payload = await request.json()
        except Exception:
            payload = {}

    if HAS_DB:
        try:
            async with AsyncSessionLocal() as session:
                st_code = user.get("stationCode") or payload.get("stationCode")
                st_res = await session.execute(select(PoliceStation).where(PoliceStation.station_code == st_code))
                station = st_res.scalar_one_or_none()
                if not station:
                    st_res = await session.execute(select(PoliceStation).limit(1))
                    station = st_res.scalar_one_or_none()

                receiving_officer_uuid = await resolve_receiving_officer_id(session, user, payload)

                ref_no = payload.get("complaintReferenceNumber") or payload.get("caseRefNo")
                existing = None
                if ref_no:
                    existing = await find_complaint_by_ref(session, ref_no)

                if not existing:
                    ref_no = payload.get("complaintReferenceNumber") or payload.get("caseRefNo") or f"DRAFT-{station.station_code if station else 'STATION'}-{int(time.time()*1000)}"
                    existing = Complaint(
                        complaint_reference_number=ref_no,

                        police_station_id=station.station_id if station else None,
                        receiving_officer_id=receiving_officer_uuid,
                        complaint_status="Draft"
                    )
                    session.add(existing)

                def _safe_str(v, max_l):
                    if not v:
                        return None
                    s = str(v).strip()
                    return s[:max_l] if len(s) > max_l else s

                # Update progressive draft fields
                existing.draft_step = payload.get("draftStep", 1)
                incoming_audio = payload.get("cleanedAudioPath")
                if incoming_audio and not str(incoming_audio).startswith("blob:"):
                    existing.cleaned_audio_path = incoming_audio
                existing.raw_transcript_text = payload.get("rawTranscriptText") or existing.raw_transcript_text
                existing.formal_complaint_letter = payload.get("formalComplaintLetter") or existing.formal_complaint_letter
                existing.letter_language = payload.get("letterLanguage") or payload.get("letter_language") or existing.letter_language or "kn"
                existing.complainant_name = _safe_str(payload.get("complainantName"), 255) or existing.complainant_name
                existing.father_or_husband_name = _safe_str(payload.get("fatherOrHusbandName"), 255) or existing.father_or_husband_name
                existing.age = _safe_str(payload.get("age"), 100) or existing.age
                existing.gender = _safe_str(payload.get("gender"), 100) or existing.gender
                existing.residential_address = payload.get("address") or existing.residential_address
                existing.mobile_number = _safe_str(payload.get("mobileNumber"), 255) or existing.mobile_number
                existing.identification_details = _safe_str(payload.get("aadhaarNumber"), 255) or existing.identification_details
                existing.incident_date = _safe_str(payload.get("incidentDate"), 50) or existing.incident_date
                existing.incident_time = _safe_str(payload.get("incidentTime"), 50) or existing.incident_time
                existing.incident_location = payload.get("incidentLocation") or existing.incident_location
                existing.incident_description = payload.get("incidentDescription") or existing.incident_description
                existing.nature_of_incident = _safe_str(payload.get("incidentNature"), 100) or existing.nature_of_incident
                saved_docs = supporting_docs_from_form or payload.get("files") or payload.get("evidenceFiles") or existing.supporting_documents or []
                existing.supporting_documents = saved_docs

                await session.commit()
                await session.refresh(existing)

                saved_case = {
                    "caseRefNo": existing.complaint_reference_number,
                    "complaintReferenceNumber": existing.complaint_reference_number,
                    "draftStep": existing.draft_step,
                    "status": existing.complaint_status,
                    "complaint_status": existing.complaint_status,
                    "rawTranscriptText": existing.raw_transcript_text,
                    "formalComplaintLetter": existing.formal_complaint_letter,
                    "letterLanguage": existing.letter_language or "kn",
                    "letter_language": existing.letter_language or "kn",
                    "cleanedAudioPath": existing.cleaned_audio_path,
                    "complainantName": existing.complainant_name,
                    "fatherOrHusbandName": existing.father_or_husband_name,
                    "age": existing.age,
                    "gender": existing.gender,
                    "address": existing.residential_address,
                    "mobileNumber": existing.mobile_number,
                    "aadhaarNumber": existing.identification_details,
                    "incidentDate": existing.incident_date,
                    "incidentTime": existing.incident_time,
                    "incidentLocation": existing.incident_location,
                    "incidentNature": existing.nature_of_incident,
                    "incidentDescription": existing.incident_description
                }
                return {
                    "status": "success",
                    "message": f"Draft saved at Step {existing.draft_step}",
                    "complaintReferenceNumber": existing.complaint_reference_number,
                    "caseRefNo": existing.complaint_reference_number,
                    "draftStep": existing.draft_step,
                    "case": saved_case
                }
        except Exception as e:
            logger.error("Save draft DB error", exc_info=True)
            raise HTTPException(status_code=500, detail="Failed to save draft in database.")

    raise HTTPException(status_code=500, detail="Database session not active.")


@router.post("/api/cases/upload-evidence")
@router.post("/cases/upload-evidence")
async def api_upload_evidence_file(file: UploadFile = File(...), category: Optional[str] = Form(None), request: Request = None):
    """
    Saves an evidence file to disk (/storage/media/) immediately on selection
    and returns its permanent storage URI.
    """
    try:
        user = get_current_user_from_req(request)
        ef_bytes = await file.read()
        if not ef_bytes:
            raise HTTPException(status_code=400, detail="Empty file bytes.")
        
        fname = file.filename or "uploaded_evidence.bin"
        ext = os.path.splitext(fname)[1].lstrip(".").lower() or "bin"
        
        subfolder = "documents"
        if ext in ["jpg", "jpeg", "png", "webp", "gif", "bmp"]:
            subfolder = "images"
        elif ext in ["mp4", "mkv", "avi", "mov", "webm"]:
            subfolder = "videos"
        elif ext in ["mp3", "wav", "m4a", "aac", "ogg", "flac"]:
            subfolder = "audio"
            
        cat = category or subfolder
        saved_uri = StorageManager.save_file(ef_bytes, subfolder=subfolder, extension=ext)
        
        if not saved_uri:
            raise HTTPException(status_code=500, detail="Failed to write file to disk storage.")
            
        file_info = {
            "name": fname,
            "filename": fname,
            "uri": saved_uri,
            "url": saved_uri,
            "category": cat,
            "type": subfolder,
            "size": len(ef_bytes)
        }
        
        return {
            "status": "success",
            "file": file_info
        }
    except Exception as e:
        logger.error("Error in upload_evidence_file", exc_info=True)
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/api/cases")
async def api_create_case(request: Request):
    user = get_current_user_from_req(request)
    content_type = request.headers.get("content-type", "")
    
    if "multipart/form-data" in content_type:
        try:
            form_data = await request.form()
            case_payload_str = form_data.get("caseData")
            case_payload = json.loads(case_payload_str) if case_payload_str else {}
            audio_file = form_data.get("audioFile")
            if case_payload.get("cleanedAudioPath") and str(case_payload["cleanedAudioPath"]).startswith("blob:"):
                case_payload["cleanedAudioPath"] = None

            # Only save audioFile via StorageManager if no processed audio path exists
            if audio_file and hasattr(audio_file, "read") and not case_payload.get("cleanedAudioPath"):
                contents = await audio_file.read()
                if contents:
                    saved_uri = StorageManager.save_file(contents, subfolder="audio", extension="wav")
                    if saved_uri:
                        case_payload["cleanedAudioPath"] = saved_uri

            evidence_files = form_data.getlist("evidenceFiles")
            supporting_docs = []

            if evidence_files:
                for ef in evidence_files:
                    if hasattr(ef, "read") and hasattr(ef, "filename") and ef.filename:
                        ef_bytes = await ef.read()
                        if ef_bytes:
                            fname = ef.filename
                            ext = os.path.splitext(fname)[1].lstrip(".").lower() or "bin"
                            subfolder = "documents"
                            if ext in ["jpg", "jpeg", "png", "webp", "gif", "bmp"]:
                                subfolder = "images"
                            elif ext in ["mp4", "mkv", "avi", "mov", "webm"]:
                                subfolder = "videos"
                            elif ext in ["mp3", "wav", "m4a", "aac", "ogg"]:
                                subfolder = "audio"

                            saved_uri = StorageManager.save_file(ef_bytes, subfolder=subfolder, extension=ext)
                            if saved_uri:
                                supporting_docs.append({
                                    "name": fname,
                                    "uri": saved_uri,
                                    "url": saved_uri,
                                    "category": subfolder,
                                    "type": subfolder,
                                    "size": len(ef_bytes)
                                })

            if not supporting_docs and case_payload.get("files") and isinstance(case_payload["files"], list):
                supporting_docs = case_payload["files"]

            case_payload["files"] = supporting_docs
        except Exception as form_err:
            logger.error("Error parsing multipart form data in create_case", exc_info=True)
            try:
                case_payload = await request.json()
            except Exception:
                case_payload = {}
    else:
        try:
            case_payload = await request.json()
        except Exception:
            case_payload = {}
        
    if HAS_DB:
        try:
            async with AsyncSessionLocal() as session:
                station_code = case_payload.get("stationCode") or (user.get("stationCode") if user else None)
                station = None
                if station_code:
                    st_res = await session.execute(
                        select(PoliceStation).where(
                            (PoliceStation.station_code == station_code) | 
                            (PoliceStation.station_code.startswith(station_code))
                        )
                    )
                    station = st_res.scalars().first()
                
                if not station:
                    st_res = await session.execute(select(PoliceStation).limit(1))
                    station = st_res.scalar_one_or_none()

                st_code = station.station_code if (station and station.station_code) else "BGM-APMC-002"
                # Generate Official KSP Complaint Reference Number (BGM-APMC-002/2026/000001) via Option B Sequence Generator
                ref_no = await generate_official_complaint_number(session, st_code, now_ist_naive())

                receiving_officer_uuid = await resolve_receiving_officer_id(session, user, case_payload)

                # Check if updating an existing draft or complaint
                existing_ref = (
                    case_payload.get("complaintReferenceNumber") or 
                    case_payload.get("caseRefNo") or 
                    case_payload.get("draftRef") or 
                    case_payload.get("draft_ref") or 
                    case_payload.get("draftId")
                )
                target_complaint = None
                if existing_ref:
                    target_complaint = await find_complaint_by_ref(session, existing_ref)

                if not target_complaint:
                    target_complaint = Complaint(
                        complaint_reference_number=ref_no,
                        police_station_id=station.station_id if station else None
                    )
                    session.add(target_complaint)
                else:
                    # Upgrade draft reference number to official KSP complaint reference number upon registration
                    target_complaint.complaint_reference_number = ref_no

                target_complaint.police_station_id = station.station_id if station else None
                target_complaint.receiving_officer_id = receiving_officer_uuid
                target_complaint.complainant_name = case_payload.get("complainantName", "Unknown")
                target_complaint.father_or_husband_name = case_payload.get("fatherOrHusbandName")
                target_complaint.age = str(case_payload.get("age", ""))
                target_complaint.gender = case_payload.get("gender")
                raw_mob = case_payload.get("mobileNumber") or case_payload.get("complainantMobile") or ""
                target_complaint.mobile_number = re.sub(r'\D', '', str(raw_mob))[:10] if raw_mob else None
                target_complaint.identification_details = case_payload.get("aadhaarNumber")
                target_complaint.incident_date = case_payload.get("incidentDate")
                target_complaint.incident_time = case_payload.get("incidentTime")
                target_complaint.incident_location = case_payload.get("incidentLocation")
                target_complaint.incident_description = case_payload.get("incidentDescription")
                target_complaint.nature_of_incident = case_payload.get("incidentNature")
                letter_val = (
                    case_payload.get("formalComplaintLetter") or 
                    case_payload.get("complaintLetter") or 
                    case_payload.get("letterText") or 
                    case_payload.get("complaint_letter")
                )
                transcript_val = case_payload.get("rawTranscriptText") or case_payload.get("transcript") or case_payload.get("transcriptText")

                target_complaint.raw_transcript_text = transcript_val or target_complaint.raw_transcript_text
                target_complaint.formal_complaint_letter = letter_val or target_complaint.formal_complaint_letter
                target_complaint.letter_language = case_payload.get("letterLanguage") or case_payload.get("letter_language") or target_complaint.letter_language or "kn"
                audio_path_val = (
                    case_payload.get("cleanedAudioPath") or 
                    case_payload.get("cleaned_audio_path") or 
                    case_payload.get("audioUrl") or 
                    case_payload.get("audio_path")
                )
                if audio_path_val and not str(audio_path_val).startswith("blob:"):
                    gcs_filename = os.path.basename(str(audio_path_val))
                    base_no_ext, ext = os.path.splitext(gcs_filename)
                    mp3_filename = f"{base_no_ext}.mp3" if ext.lower() == ".wav" else gcs_filename

                    from app.core.config import settings as _s
                    if _s.GCS_BUCKET_NAME:
                        try:
                            from google.cloud import storage as gcs_storage
                            gcs_cl = gcs_storage.Client()
                            bkt = gcs_cl.bucket(_s.GCS_BUCKET_NAME)

                            temp_mp3_blob = bkt.blob(f"audio/temp/{mp3_filename}")
                            temp_wav_blob = bkt.blob(f"audio/temp/{gcs_filename}")

                            if temp_mp3_blob.exists():
                                bkt.copy_blob(temp_mp3_blob, bkt, f"audio/permanent/{mp3_filename}")
                                logger.info("Promoted temp MP3 to GCS permanent", extra={"mp3": mp3_filename})
                                try:
                                    temp_mp3_blob.delete()
                                except Exception:
                                    pass
                                target_complaint.cleaned_audio_path = f"/api/v1/complaint/audio/{mp3_filename}"
                            elif str(audio_path_val).startswith("gs://") or "/storage/media/" in str(audio_path_val):
                                target_complaint.cleaned_audio_path = str(audio_path_val)
                            else:
                                target_complaint.cleaned_audio_path = f"/api/v1/complaint/audio/{mp3_filename}"

                            if temp_wav_blob.exists() and gcs_filename != mp3_filename:
                                try:
                                    temp_wav_blob.delete()
                                    logger.info("Deleted temp WAV from GCS", extra={"wav": gcs_filename})
                                except Exception:
                                    pass
                        except Exception as gcs_promo_err:
                            logger.warning("GCS audio promotion failed in api_create_case", extra={"error": str(gcs_promo_err)})
                            target_complaint.cleaned_audio_path = str(audio_path_val) if str(audio_path_val).startswith("gs://") else f"/api/v1/complaint/audio/{mp3_filename}"
                    else:
                        target_complaint.cleaned_audio_path = str(audio_path_val) if str(audio_path_val).startswith("gs://") else f"/api/v1/complaint/audio/{mp3_filename}"
                # Validate file categories and extensions server-side
                allowed_doc = {".pdf"}
                allowed_img = {".jpg", ".jpeg", ".png", ".webp"}
                allowed_vid = {".mp4", ".webm", ".mkv", ".avi", ".mov"}
                allowed_aud = {".mp3", ".wav", ".m4a", ".ogg", ".aac", ".flac", ".mp4"}

                raw_files = case_payload.get("files", [])
                validated_files = []
                for f in raw_files:
                    fname = f.get("name", "") if isinstance(f, dict) else str(f)
                    cat = f.get("category", "documents") if isinstance(f, dict) else "documents"
                    ext = os.path.splitext(fname)[1].lower()
                    
                    if cat == "documents" and ext and ext not in allowed_doc:
                        raise HTTPException(status_code=400, detail=f"Invalid document format '{fname}'. Only PDF (.pdf) files allowed under Documents.")
                    elif cat == "images" and ext and ext not in allowed_img:
                        raise HTTPException(status_code=400, detail=f"Invalid photo format '{fname}'. Only image files (.jpg, .jpeg, .png, .webp) allowed under Photos.")
                    elif cat == "videos" and ext and ext not in allowed_vid:
                        raise HTTPException(status_code=400, detail=f"Invalid video format '{fname}'. Only video files (.mp4, .mkv, .avi, .webm) allowed under CCTV Videos.")
                    elif cat == "audio" and ext and ext not in allowed_aud:
                        raise HTTPException(status_code=400, detail=f"Invalid audio format '{fname}'. Only audio files (.mp3, .wav, .m4a) allowed under Audio Clips.")
                    
                    validated_files.append(f)

                if not validated_files and target_complaint.supporting_documents:
                    validated_files = target_complaint.supporting_documents
                elif target_complaint.supporting_documents and isinstance(target_complaint.supporting_documents, list):
                    existing_map = { (doc.get("name") if isinstance(doc, dict) else str(doc)): doc for doc in target_complaint.supporting_documents }
                    merged_files = []
                    for vf in validated_files:
                        if isinstance(vf, dict):
                            fname = vf.get("name")
                            if fname in existing_map and isinstance(existing_map[fname], dict):
                                ex_doc = existing_map[fname]
                                vf["uri"] = vf.get("uri") or ex_doc.get("uri") or ex_doc.get("url")
                                vf["url"] = vf.get("url") or ex_doc.get("url") or ex_doc.get("uri")
                                vf["category"] = vf.get("category") or ex_doc.get("category")
                        merged_files.append(vf)
                    validated_files = merged_files

                target_complaint.supporting_documents = validated_files
                target_complaint.complaint_status = "Registered"
                target_complaint.draft_step = 5
                target_complaint.received_on = now_ist_naive()

                await session.commit()
                await session.refresh(target_complaint)
                
                case_payload["complaintReferenceNumber"] = ref_no
                case_payload["caseRefNo"] = ref_no
                ist_now = now_display()
                case_payload["dateOfComplaint"] = ist_now
                case_payload["receivedOn"]      = ist_now
                if user:
                    case_payload["receivingOfficer"] = user.get("name", "")
                    case_payload["receivingOfficerKgid"] = user.get("kgidNumber", "")
                    case_payload["receivingOfficerDesignation"] = user.get("designation", "")
                return {"status": "success", "case": case_payload, "complaintReferenceNumber": ref_no}
        except HTTPException:
            raise
        except Exception as e:
            logger.error("Create case DB error", exc_info=True)
            raise HTTPException(status_code=500, detail=f"Database insertion failed: {str(e)}")

    raise HTTPException(status_code=500, detail="Database session not active.")


@router.get("/api/cases/{case_ref_no:path}/audio")
async def api_get_case_audio(request: Request, case_ref_no: str):
    """Streams cleaned compressed audio for a registered case."""
    actor = get_current_user_from_req(request)
    if not actor:
        token_param = request.query_params.get("token")
        if token_param:
            try:
                from app.core.security import verify_jwt_token
                actor = verify_jwt_token(token_param)
            except Exception:
                pass

    decoded_ref_no = urllib.parse.unquote(case_ref_no)
    if HAS_DB:
        try:
            async with AsyncSessionLocal() as session:
                complaint = await find_complaint_by_ref(session, case_ref_no)
                audio_path = None
                if complaint:
                    if complaint.cleaned_audio_path and not complaint.cleaned_audio_path.startswith("blob:"):
                        audio_path = complaint.cleaned_audio_path
                    elif complaint.supporting_documents and isinstance(complaint.supporting_documents, list):
                        for doc in complaint.supporting_documents:
                            uri = doc.get("uri") or doc.get("url") if isinstance(doc, dict) else str(doc)
                            if uri and any(uri.lower().endswith(ext) for ext in [".mp3", ".wav", ".m4a", ".ogg", ".aac", ".flac", ".mp4"]):
                                audio_path = uri
                                break

                if audio_path:
                    # ── 1. If audio_path is a direct gs:// URI ──────────────────────────
                    if audio_path.startswith("gs://"):
                        try:
                            from app.core.storage import StorageManager
                            audio_bytes = StorageManager.stream_download(audio_path)
                            if audio_bytes:
                                fname = os.path.basename(audio_path)
                                media_type = "audio/mpeg" if fname.endswith(".mp3") else "audio/wav"
                                logger.info("Streaming case audio from GCS gs:// URI", extra={"case": decoded_ref_no, "uri": audio_path})
                                from fastapi.responses import Response
                                return Response(
                                    content=audio_bytes,
                                    media_type=media_type,
                                    headers={
                                        "Content-Disposition": f'inline; filename="{fname}"',
                                        "Accept-Ranges": "bytes",
                                        "Cache-Control": "public, max-age=3600"
                                    }
                                )
                        except Exception as gs_err:
                            logger.error("Failed to stream gs:// audio URI", extra={"case": decoded_ref_no, "error": str(gs_err)})

                    # ── 2. Cloud: GCS search across all potential paths & extensions ─────
                    gcs_filename = os.path.basename(audio_path)
                    base_no_ext, current_ext = os.path.splitext(gcs_filename)
                    current_ext = current_ext.lower()
                    alt_ext = ".mp3" if current_ext == ".wav" else (".wav" if current_ext == ".mp3" else current_ext)
                    alt_filename = f"{base_no_ext}{alt_ext}"
                    sha_prefix = base_no_ext[:2] if len(base_no_ext) >= 2 else ""

                    from app.core.config import settings as _settings
                    if _settings.GCS_BUCKET_NAME:
                        try:
                            from google.cloud import storage as gcs_storage
                            from google.cloud.exceptions import NotFound as GCSNotFound
                            gcs_client = gcs_storage.Client()
                            bucket = gcs_client.bucket(_settings.GCS_BUCKET_NAME)

                            gcs_candidate_paths = [
                                f"audio/permanent/{gcs_filename}",
                                f"audio/permanent/{alt_filename}",
                                f"audio/temp/{gcs_filename}",
                                f"audio/temp/{alt_filename}",
                                f"media/audio/sha256/{sha_prefix}/{gcs_filename}",
                                f"media/audio/sha256/{sha_prefix}/{alt_filename}",
                                f"media/audio/{gcs_filename}",
                                f"media/audio/{alt_filename}",
                            ]

                            for gcs_path in gcs_candidate_paths:
                                blob = bucket.blob(gcs_path)
                                try:
                                    audio_bytes = blob.download_as_bytes()
                                    target_filename = os.path.basename(gcs_path)
                                    resolved_ext = os.path.splitext(target_filename)[1].lower()
                                    media_type = "audio/mpeg" if resolved_ext == ".mp3" else "audio/wav"
                                    logger.info("Streaming case audio from GCS bucket", extra={"case": decoded_ref_no, "gcs_path": gcs_path})
                                    from fastapi.responses import Response
                                    return Response(
                                        content=audio_bytes,
                                        media_type=media_type,
                                        headers={
                                            "Content-Disposition": f'inline; filename="{target_filename}"',
                                            "Accept-Ranges": "bytes",
                                            "Cache-Control": "public, max-age=3600"
                                        }
                                    )
                                except GCSNotFound:
                                    continue

                            # ── Fallback GCS blob search by filename substring or case reference sequence ──
                            try:
                                ref_seq = decoded_ref_no.split("/")[-1] if "/" in decoded_ref_no else decoded_ref_no
                                for search_prefix in ["audio/", "media/"]:
                                    blobs = bucket.list_blobs(prefix=search_prefix)
                                    for blob in blobs:
                                        match_by_name = base_no_ext and base_no_ext in blob.name
                                        match_by_seq = ref_seq and len(ref_seq) >= 4 and ref_seq in blob.name
                                        if match_by_name or match_by_seq:
                                            audio_bytes = blob.download_as_bytes()
                                            target_filename = os.path.basename(blob.name)
                                            resolved_ext = os.path.splitext(target_filename)[1].lower()
                                            media_type = "audio/mpeg" if resolved_ext == ".mp3" else "audio/wav"
                                            logger.info("Streaming case audio from GCS fuzzy search", extra={"case": decoded_ref_no, "gcs_path": blob.name})
                                            from fastapi.responses import Response
                                            return Response(
                                                content=audio_bytes,
                                                media_type=media_type,
                                                headers={
                                                    "Content-Disposition": f'inline; filename="{target_filename}"',
                                                    "Accept-Ranges": "bytes",
                                                    "Cache-Control": "public, max-age=3600"
                                                }
                                            )
                            except Exception as fz_err:
                                logger.warning("GCS fuzzy search error", extra={"error": str(fz_err)})

                        except Exception as gcs_err:
                            logger.error("GCS audio stream lookup failed", extra={"case": decoded_ref_no, "error": str(gcs_err)})

                    # ── 3. Local disk fallback (dev mode) ──────────────────────────────────
                    from app.core.config import settings as _s
                    from app.core.storage import StorageManager
                    
                    for candidate_name in [gcs_filename, alt_filename]:
                        local_path = os.path.join(_s.AUDIO_UPLOAD_DIR, candidate_name)
                        if os.path.exists(local_path):
                            media_type = "audio/mpeg" if candidate_name.endswith(".mp3") else "audio/wav"
                            return FileResponse(local_path, media_type=media_type, headers={"Accept-Ranges": "bytes", "Cache-Control": "public, max-age=3600"})
                        
                        resolved_path = StorageManager.resolve_file_path(candidate_name)
                        if resolved_path and os.path.exists(resolved_path):
                            media_type = "audio/mpeg" if resolved_path.endswith(".mp3") else "audio/wav"
                            return FileResponse(resolved_path, media_type=media_type, headers={"Accept-Ranges": "bytes", "Cache-Control": "public, max-age=3600"})

                # ── 4. Fallback to latest audio file in AUDIO_UPLOAD_DIR if available ──────
                from app.core.config import settings as _s
                if os.path.exists(_s.AUDIO_UPLOAD_DIR):
                    audio_files = [
                        os.path.join(_s.AUDIO_UPLOAD_DIR, f) for f in os.listdir(_s.AUDIO_UPLOAD_DIR)
                        if f.lower().endswith(('.mp3', '.wav', '.mp4', '.m4a', '.ogg'))
                    ]
                    if audio_files:
                        audio_files.sort(key=os.path.getmtime, reverse=True)
                        return FileResponse(audio_files[0], media_type="audio/mpeg" if audio_files[0].endswith(".mp3") else "audio/wav", headers={"Accept-Ranges": "bytes", "Cache-Control": "public, max-age=3600"})

        except Exception as e:
            logger.error("Audio streaming DB error", exc_info=True)

    raise HTTPException(status_code=404, detail="Audio statement file not found for this case.")




@router.get("/api/cases/{case_ref_no:path}/letter-pdf")
async def api_get_case_letter_pdf(case_ref_no: str):
    """Generates and streams Complaint Letter PDF for given case reference number."""
    decoded_ref_no = urllib.parse.unquote(case_ref_no)
    if HAS_DB:
        try:
            async with AsyncSessionLocal() as session:
                complaint = await find_complaint_by_ref(session, case_ref_no)
                if not complaint:
                    raise HTTPException(status_code=404, detail="Case record not found.")

                station_name = "Police Station"
                station_code = ""
                place = ""
                if complaint.police_station_id:
                    st_res = await session.execute(select(PoliceStation).where(PoliceStation.station_id == complaint.police_station_id))
                    st = st_res.scalar_one_or_none()
                    if st:
                        station_name = st.station_name
                        station_code = st.station_code
                        place = st.district

                letter_text = (
                    complaint.formal_complaint_letter or 
                    complaint.raw_transcript_text or 
                    "No formal complaint letter text available for this case."
                )

                # Fetch letter_language strictly from database selection (no regex auto-detection)
                db_letter_lang = getattr(complaint, 'letter_language', None) or "kn"

                payload = {
                    "bodyText": letter_text,
                    "letterText": letter_text,
                    "formalComplaintLetter": letter_text,
                    "letter_language": db_letter_lang,
                    "letterLanguage": db_letter_lang,
                    "complainantName": complaint.complainant_name or "",
                    "mobileNumber": complaint.mobile_number or "",
                    "mobile_number": complaint.mobile_number or "",
                    "stationName": station_name,
                    "stationCode": station_code,
                    "place": place or station_name,
                    "caseRefNo": complaint.complaint_reference_number,
                    "receivedOn": format_ist(complaint.received_on) if complaint.received_on else format_ist(now_ist_naive()),
                    "date": format_display_date(complaint.received_on) if complaint.received_on else format_display_date(now_ist_naive())
                }

                from app.api.v1.complaint import ensure_pdf_service_running
                await ensure_pdf_service_running()
                pdf_service_url = f"http://localhost:{settings.PDF_SERVICE_PORT}/generate-pdf"
                async with httpx.AsyncClient() as client:
                    response = await client.post(pdf_service_url, json={
                        "type": "letter",
                        "data": payload
                    }, timeout=30.0)
                    
                    if response.status_code != 200:
                        raise HTTPException(status_code=response.status_code, detail="PDF service failed: " + response.text)
                        
                    clean_ref = decoded_ref_no.replace('/', '_')
                    filename = f"Complaint_Letter_{clean_ref}.pdf"
                    return StreamingResponse(
                        io.BytesIO(response.content),
                        media_type="application/pdf",
                        headers={"Content-Disposition": f'inline; filename="{filename}"'}
                    )
        except HTTPException:
            raise
        except Exception as e:
            logger.error("Case letter PDF error", exc_info=True)
            raise HTTPException(status_code=500, detail="Failed to generate complaint letter PDF.")

    raise HTTPException(status_code=500, detail="Database session not active.")


@router.get("/api/cases/{case_ref_no:path}/registration-pdf")
async def get_complaint_registration_pdf(request: Request, case_ref_no: str):
    """Streams the official Complaint Registration Record PDF for direct print/download."""
    user = get_current_user_from_req(request)
    if not user:
        raise HTTPException(status_code=401, detail="Unauthorized")

    decoded_ref_no = urllib.parse.unquote(case_ref_no)
    if HAS_DB:
        try:
            async with AsyncSessionLocal() as session:
                c = await find_complaint_by_ref(session, case_ref_no)
                if not c:
                    raise HTTPException(status_code=404, detail="Case record not found.")

                st_name = "Police Station"
                st_code = ""
                st_district = ""
                if c.police_station_id:
                    st_res = await session.execute(select(PoliceStation).where(PoliceStation.station_id == c.police_station_id))
                    st = st_res.scalar_one_or_none()
                    if st:
                        st_name = st.station_name
                        st_code = st.station_code
                        st_district = st.district

                off_name = ""
                off_badge = ""
                off_desig = ""
                if c.receiving_officer_id:
                    off_res = await session.execute(select(User).where(User.user_id == c.receiving_officer_id))
                    off_obj = off_res.scalar_one_or_none()
                    if off_obj:
                        off_name = off_obj.full_name or ""
                        off_badge = off_obj.kgid_number or ""
                        off_desig = off_obj.designation or ""

                # Fetch Full Edit History from DB (ordered oldest -> newest) with User JOIN
                hist_res = await session.execute(
                    select(ComplaintEditHistory, User)
                    .outerjoin(User, ComplaintEditHistory.edited_by_user_id == User.user_id)
                    .where(ComplaintEditHistory.complaint_id == c.complaint_id)
                    .order_by(ComplaintEditHistory.edited_at.asc())
                )
                history_rows = hist_res.all()
                edit_history_list = [
                    {
                        "editedByName": u.full_name if u else "Officer",
                        "editedByKgid": u.kgid_number if u else "",
                        "editedByDesignation": u.designation if u else "",
                        "editReason": h.edit_reason or "",
                        "fieldsChanged": h.fields_changed or [],
                        "editedAt": format_ist(h.edited_at) if h.edited_at else ""
                    }
                    for h, u in history_rows
                ]

                last_edited_name = ""
                last_edited_kgid = ""
                last_edited_desig = ""
                last_edited_at = ""
                if history_rows:
                    last_h, last_u = history_rows[-1]
                    last_edited_name = last_u.full_name if last_u else "Officer"
                    last_edited_kgid = last_u.kgid_number if last_u else ""
                    last_edited_desig = last_u.designation if last_u else ""
                    last_edited_at = format_ist(last_h.edited_at) if last_h.edited_at else ""

                payload = {
                    "complaintReferenceNumber": c.complaint_reference_number,
                    "caseRefNo": c.complaint_reference_number,
                    "complainantName": c.complainant_name or "",
                    "fatherOrHusbandName": c.father_or_husband_name or "",
                    "age": c.age or "",
                    "gender": c.gender or "",
                    "address": c.residential_address or "",
                    "mobileNumber": c.mobile_number or "",
                    "aadhaarNumber": c.identification_details or "",
                    "incidentDate": ((c.incident_date or "").split(" ")[0].split("T")[0]).strip(),
                    "incidentTime": c.incident_time or "",
                    "incidentDateTime": f"{((c.incident_date or '').split(' ')[0].split('T')[0]).strip()} {c.incident_time or ''}".strip(),
                    "incidentLocation": c.incident_location or "",
                    "incidentNature": c.nature_of_incident or "",
                    "incidentDescription": c.incident_description or "",
                    "dateOfComplaint": format_display(c.received_on) if c.received_on else now_display(),
                    "status": c.complaint_status,
                    "cleanedAudioPath": c.cleaned_audio_path or "",
                    "rawTranscriptText": c.raw_transcript_text or "",
                    "formalComplaintLetter": c.formal_complaint_letter or "",
                    "stationCode": st_code,
                    "stationName": st_name,
                    "district": st_district,
                    "receivingOfficer": off_name,
                    "receivingOfficerKgid": off_badge,
                    "receivingOfficerDesignation": off_desig,
                    "editHistory": edit_history_list,
                    "lastEditedByName": last_edited_name,
                    "lastEditedByKgid": last_edited_kgid,
                    "lastEditedByDesignation": last_edited_desig,
                    "lastEditedAt": last_edited_at,
                    "files": c.supporting_documents or [],
                    "attachedDocuments": c.supporting_documents or [],
                    "supporting_documents": c.supporting_documents or [],
                    "language": "kn",
                    "letter_language": "kn",
                    "letterLanguage": "kn",
                }

                from app.api.v1.complaint import ensure_pdf_service_running
                await ensure_pdf_service_running()
                pdf_service_url = f"http://localhost:{settings.PDF_SERVICE_PORT}/generate-pdf"
                
                # Registration copy PDF must STRICTLY ALWAYS use Kannada language ("kn")
                payload["language"] = "kn"
                payload["letterLanguage"] = "kn"
                
                async with httpx.AsyncClient() as client:
                    response = await client.post(pdf_service_url, json={
                        "type": "registration",
                        "data": payload
                    }, timeout=30.0)

                    if response.status_code != 200:
                        raise HTTPException(status_code=response.status_code, detail="PDF service failed: " + response.text)

                    clean_ref = decoded_ref_no.replace('/', '_')
                    filename = f"Complaint_Registration_{clean_ref}.pdf"
                    return StreamingResponse(
                        io.BytesIO(response.content),
                        media_type="application/pdf",
                        headers={"Content-Disposition": f'inline; filename="{filename}"'}
                    )
        except HTTPException:
            raise
        except Exception as e:
            logger.error("Registration PDF error", exc_info=True)
            raise HTTPException(status_code=500, detail="Failed to generate registration PDF.")

    raise HTTPException(status_code=500, detail="Database session not active.")


@router.get("/storage/media/{file_path:path}")
@router.get("/api/media/{file_path:path}")
async def api_get_media_file(request: Request, file_path: str):
    """Streams audio, images, PDFs, videos, and documents from unified storage directory."""
    decoded_path = urllib.parse.unquote(file_path)
    resolved_path = StorageManager.resolve_file_path(decoded_path)
    if resolved_path and os.path.exists(resolved_path):
        ext = os.path.splitext(resolved_path)[1].lstrip(".").lower()
        media_type = "application/octet-stream"
        if ext in ["jpg", "jpeg"]:
            media_type = "image/jpeg"
        elif ext == "png":
            media_type = "image/png"
        elif ext == "webp":
            media_type = "image/webp"
        elif ext == "pdf":
            media_type = "application/pdf"
        elif ext == "mp4":
            media_type = "video/mp4"
        elif ext in ["wav", "mp3", "m4a", "ogg"]:
            media_type = f"audio/{ext if ext != 'mp3' else 'mpeg'}"

        return FileResponse(resolved_path, media_type=media_type)

    raise HTTPException(status_code=404, detail="Media evidence file not found.")


SENIOR_ROLES = {"system_admin", "developer", "Sub-Inspector", "Inspector", "DSP", "SP", "DIG", "IG", "ADG", "DGP"}

EDITABLE_FIELDS_MAP = {
    "complainantName":       ("complainant_name",       "Complainant Name"),
    "fatherOrHusbandName":   ("father_or_husband_name", "Father/Husband Name"),
    "age":                   ("age",                    "Age"),
    "gender":                ("gender",                 "Gender"),
    "mobileNumber":          ("mobile_number",          "Mobile Number"),
    "address":               ("residential_address",    "Address"),
    "incidentDate":          ("incident_date",          "Incident Date"),
    "incidentTime":          ("incident_time",          "Incident Time"),
    "incidentLocation":      ("incident_location",      "Incident Location"),
    "incidentNature":        ("nature_of_incident",     "Nature of Incident"),
    "incidentDescription":   ("incident_description",   "Incident Description"),
    "jurisdictionConfirmed": ("jurisdiction_details",   "Jurisdiction"),
}

SENIOR_ROLES = {
    "sub-inspector", "sub inspector", "police sub-inspector", "psi",
    "inspector", "police inspector", "circle inspector", "pi", "ci",
    "dsp", "sp", "dig", "ig", "adg", "dgp", "station house officer", "sho",
    "system_admin", "developer", "admin", "station_officer"
}

def _is_senior(user: dict) -> bool:
    if not user:
        return False
    role = (user.get("role") or "").lower()
    designation = (user.get("designation") or "").lower()
    if role in {"system_admin", "developer", "admin", "station_officer"}:
        return True
    return any(sr in designation for sr in SENIOR_ROLES) or any(sr in role for sr in SENIOR_ROLES)


@router.get("/api/cases/{case_ref_no:path}/history")
async def api_get_case_history(request: Request, case_ref_no: str):
    """Returns full chronological edit history for a case."""
    actor = get_current_user_from_req(request)
    decoded_ref_no = urllib.parse.unquote(case_ref_no)
    if not HAS_DB:
        return {"history": []}
    try:
        async with AsyncSessionLocal() as session:
            res = await session.execute(select(Complaint).where(Complaint.complaint_reference_number == decoded_ref_no))
            complaint = res.scalar_one_or_none()
            if not complaint:
                raise HTTPException(status_code=404, detail="Case not found.")

            hist_res = await session.execute(
                select(ComplaintEditHistory, User)
                .outerjoin(User, ComplaintEditHistory.edited_by_user_id == User.user_id)
                .where(ComplaintEditHistory.complaint_id == complaint.complaint_id)
                .order_by(ComplaintEditHistory.edited_at.desc())
            )
            history_rows = hist_res.all()
            return {
                "history": [
                    {
                        "historyId": str(h.history_id),
                        "editedByName": u.full_name if u else "",
                        "editedByKgid": u.kgid_number if u else "",
                        "editedByDesignation": u.designation if u else "",
                        "editReason": h.edit_reason or "",
                        "fieldsChanged": h.fields_changed or [],
                        "editedAt": format_ist(h.edited_at)
                    }
                    for h, u in history_rows
                ]
            }
    except HTTPException:
        raise
    except Exception as e:
        logger.error("Case history error", exc_info=True)
        return {"history": []}


@router.get("/api/cases/{case_ref_no:path}/edit-grants")
async def api_get_edit_grants(request: Request, case_ref_no: str):
    """Returns all active edit grants for a case."""
    actor = get_current_user_from_req(request)
    decoded_ref_no = urllib.parse.unquote(case_ref_no)
    if not HAS_DB:
        return {"grants": []}
    try:
        async with AsyncSessionLocal() as session:
            res = await session.execute(select(Complaint).where(Complaint.complaint_reference_number == decoded_ref_no))
            complaint = res.scalar_one_or_none()
            if not complaint:
                raise HTTPException(status_code=404, detail="Case not found.")

            from sqlalchemy.orm import aliased
            GrantedToUser = aliased(User)
            GrantedByUser = aliased(User)

            g_res = await session.execute(
                select(ComplaintEditGrant, GrantedToUser, GrantedByUser)
                .outerjoin(GrantedToUser, ComplaintEditGrant.granted_to_user_id == GrantedToUser.user_id)
                .outerjoin(GrantedByUser, ComplaintEditGrant.granted_by_user_id == GrantedByUser.user_id)
                .where(and_(ComplaintEditGrant.complaint_id == complaint.complaint_id, ComplaintEditGrant.is_active == True))
            )
            grants = g_res.all()
            return {
                "grants": [
                    {
                        "grantId": str(g.grant_id),
                        "grantedToName": gt.full_name if gt else "",
                        "grantedToKgid": gt.kgid_number if gt else "",
                        "grantedByName": gb.full_name if gb else "",
                        "grantedByKgid": gb.kgid_number if gb else "",
                        "grantedAt": format_ist(g.granted_at)
                    }
                    for g, gt, gb in grants
                ]
            }
    except HTTPException:
        raise
    except Exception as e:
        logger.error("Edit grants error", exc_info=True)
        return {"grants": []}


class EditGrantPayload(BaseModel):
    grantToKgidNumber: str

@router.post("/api/cases/{case_ref_no:path}/grant-edit")
async def api_grant_edit_access(request: Request, case_ref_no: str, body: EditGrantPayload):
    """Senior officer grants edit access for a specific case to a subordinate."""
    actor = get_current_user_from_req(request)
    if not actor or not _is_senior(actor):
        raise HTTPException(status_code=403, detail="Only senior officers can grant edit access.")
    decoded_ref_no = urllib.parse.unquote(case_ref_no)
    if not HAS_DB:
        raise HTTPException(status_code=500, detail="Database not available.")
    try:
        async with AsyncSessionLocal() as session:
            res = await session.execute(select(Complaint).where(Complaint.complaint_reference_number == decoded_ref_no))
            complaint = res.scalar_one_or_none()
            if not complaint:
                raise HTTPException(status_code=404, detail="Case not found.")

            # Find target officer
            u_res = await session.execute(select(User).where(User.kgid_number == body.grantToKgidNumber))
            target_user = u_res.scalar_one_or_none()
            if not target_user:
                raise HTTPException(status_code=404, detail=f"Officer with badge '{body.grantToKgidNumber}' not found.")

            # Check for existing active grant
            exist_res = await session.execute(
                select(ComplaintEditGrant).where(
                    and_(
                        ComplaintEditGrant.complaint_id == complaint.complaint_id,
                        ComplaintEditGrant.granted_to_user_id == target_user.user_id,
                        ComplaintEditGrant.is_active == True
                    )
                )
            )
            if exist_res.scalar_one_or_none():
                return {"status": "already_granted", "message": "Edit access already active for this officer."}

            granter_uuid = None
            try:
                granter_uuid = uuid.UUID(actor.get("id", ""))
            except Exception:
                pass

            grant = ComplaintEditGrant(
                complaint_id=complaint.complaint_id,
                granted_to_user_id=target_user.user_id,
                granted_by_user_id=granter_uuid,
                granted_at=now_ist_naive(),
                is_active=True
            )
            session.add(grant)
            await session.commit()
            return {"status": "success", "message": f"Edit access granted to {target_user.full_name} ({target_user.kgid_number})."}
    except HTTPException:
        raise
    except Exception as e:
        logger.error("Grant edit error", exc_info=True)
        raise HTTPException(status_code=500, detail="Failed to grant edit access.")


@router.delete("/api/cases/{case_ref_no:path}/grant-edit/{target_badge}")
async def api_revoke_edit_access(request: Request, case_ref_no: str, target_badge: str):
    """Senior officer revokes edit access for a specific case from a subordinate."""
    actor = get_current_user_from_req(request)
    if not actor or not _is_senior(actor):
        raise HTTPException(status_code=403, detail="Only senior officers can revoke edit access.")
    decoded_ref_no = urllib.parse.unquote(case_ref_no)
    if not HAS_DB:
        raise HTTPException(status_code=500, detail="Database not available.")
    try:
        async with AsyncSessionLocal() as session:
            res = await session.execute(select(Complaint).where(Complaint.complaint_reference_number == decoded_ref_no))
            complaint = res.scalar_one_or_none()
            if not complaint:
                raise HTTPException(status_code=404, detail="Case not found.")

            u_res = await session.execute(select(User).where(User.kgid_number == target_badge))
            target_user = u_res.scalar_one_or_none()
            if not target_user:
                raise HTTPException(status_code=404, detail="Officer not found.")

            g_res = await session.execute(
                select(ComplaintEditGrant).where(
                    and_(
                        ComplaintEditGrant.complaint_id == complaint.complaint_id,
                        ComplaintEditGrant.granted_to_user_id == target_user.user_id,
                        ComplaintEditGrant.is_active == True
                    )
                )
            )
            grant = g_res.scalar_one_or_none()
            if not grant:
                return {"status": "not_found", "message": "No active grant found for this officer."}

            grant.is_active = False
            grant.revoked_at = now_ist_naive()
            await session.commit()
            return {"status": "success", "message": f"Edit access revoked from {target_user.full_name}."}
    except HTTPException:
        raise
    except Exception as e:
        logger.error("Revoke edit error", exc_info=True)
        raise HTTPException(status_code=500, detail="Failed to revoke edit access.")


@router.get("/api/cases/{case_ref_no:path}")
async def api_get_single_case(request: Request, case_ref_no: str):
    """Retrieves single draft or registered complaint record by reference number with full metadata."""
    user = get_current_user_from_req(request)
    if not user:
        raise HTTPException(status_code=401, detail="Unauthorized")

    decoded_ref_no = urllib.parse.unquote(case_ref_no)
    if HAS_DB:
        try:
            async with AsyncSessionLocal() as session:
                c = await find_complaint_by_ref(session, case_ref_no)
                if not c:
                    raise HTTPException(status_code=404, detail="Case record not found.")

                st_code = user.get("stationCode", "") if user else ""
                st_name = ""
                st_district = ""
                if c.police_station_id:
                    st_res2 = await session.execute(select(PoliceStation).where(PoliceStation.station_id == c.police_station_id))
                    st_obj2 = st_res2.scalar_one_or_none()
                    if st_obj2:
                        st_code = st_obj2.station_code
                        st_name = st_obj2.station_name or ""
                        st_district = st_obj2.district or ""

                # Fetch officer details dynamically
                off_name = ""
                off_badge = ""
                off_desig = ""
                if c.receiving_officer_id:
                    off_res = await session.execute(select(User).where(User.user_id == c.receiving_officer_id))
                    off_obj = off_res.scalar_one_or_none()
                    if off_obj:
                        off_name = off_obj.full_name or ""
                        off_badge = off_obj.kgid_number or ""
                        off_desig = off_obj.designation or ""

                if not off_name and user:
                    off_name = user.get("name", "Station Duty Officer")
                    off_badge = user.get("kgidNumber", "N/A")
                    off_desig = user.get("designation", "Duty Officer")

                if not off_name:
                    off_name = "Station Duty Officer"
                    off_badge = "N/A"
                    off_desig = "Duty Officer"

                raw_files = c.supporting_documents or []
                seen_keys = set()
                deduped_files = []
                for f in raw_files:
                    if isinstance(f, dict):
                        key = (f.get("name", ""), f.get("size", 0))
                    else:
                        key = str(f)
                    if key not in seen_keys:
                        seen_keys.add(key)
                        deduped_files.append(f)

                saved_case = {
                    "caseRefNo": c.complaint_reference_number,
                    "complaintReferenceNumber": c.complaint_reference_number,
                    "complainantName": c.complainant_name or "",
                    "fatherOrHusbandName": c.father_or_husband_name or "",
                    "age": c.age or "",
                    "gender": c.gender or "",
                    "address": c.residential_address or "",
                    "mobileNumber": c.mobile_number or "",
                    "aadhaarNumber": c.identification_details or "",
                    "incidentDate": ((c.incident_date or "").split(" ")[0].split("T")[0]).strip(),
                    "incidentTime": c.incident_time or "",
                    "incidentDateTime": f"{((c.incident_date or '').split(' ')[0].split('T')[0]).strip()} {c.incident_time or ''}".strip(),
                    "incidentLocation": c.incident_location or "",
                    "incidentNature": c.nature_of_incident or "",
                    "incidentDescription": c.incident_description or "",
                    "dateOfComplaint": format_display(c.received_on) if c.received_on else (format_display(c.created_at) if c.created_at else now_display()),
                    "status": c.complaint_status or "Draft",
                    "complaint_status": c.complaint_status or "Draft",
                    "draftStep": c.draft_step or 1,
                    "cleanedAudioPath": c.cleaned_audio_path or "",
                    "rawTranscriptText": c.raw_transcript_text or "",
                    "formalComplaintLetter": c.formal_complaint_letter or "",
                    "complaintLetter": c.formal_complaint_letter or "",
                    "letterLanguage": getattr(c, "letter_language", None) or "kn",
                    "letter_language": getattr(c, "letter_language", None) or "kn",
                    "files": deduped_files,
                    "stationCode": st_code,
                    "stationName": st_name,
                    "stationNameKn": st_name,
                    "district": st_district,
                    "districtKn": st_district,
                    "receivingOfficer": off_name,
                    "receivingOfficerKgid": off_badge,
                    "receivingOfficerDesignation": off_desig,
                    "receivingOfficerKn": off_name,
                    "receivingOfficerDesignationKn": off_desig,
                    "jurisdictionConfirmed": getattr(c, "jurisdiction_details", "") or ""
                }
                return {
                    "status": "success",
                    "case": saved_case,
                    **saved_case
                }
        except HTTPException:
            raise
        except Exception as e:
            logger.error("Fetch single case error", exc_info=True)
            raise HTTPException(status_code=500, detail="Failed to fetch case record.")

    raise HTTPException(status_code=500, detail="Database session not active.")


@router.put("/api/cases/{case_ref_no:path}")
async def api_update_case(request: Request, case_ref_no: str):
    """Updates complaint with field-level diff tracking, mandatory reason, and permission check."""
    actor = get_current_user_from_req(request)
    if not actor:
        raise HTTPException(status_code=401, detail="Authentication required.")

    decoded_ref_no = urllib.parse.unquote(case_ref_no)
    payload = await request.json()

    edit_reason = (payload.get("editReason") or "").strip()
    if not edit_reason:
        raise HTTPException(status_code=400, detail="Edit reason is required. Please provide a reason for making this change.")

    if not HAS_DB:
        raise HTTPException(status_code=500, detail="Database not available.")

    try:
        async with AsyncSessionLocal() as session:
            res = await session.execute(select(Complaint).where(Complaint.complaint_reference_number == decoded_ref_no))
            complaint = res.scalar_one_or_none()
            if not complaint:
                raise HTTPException(status_code=404, detail="Case record not found.")

            # Permission check: senior can edit, registering officer can edit, or active grant exists
            actor_badge = actor.get("kgidNumber", "")
            actor_uuid = None
            if actor and actor.get("id"):
                try:
                    actor_uuid = uuid.UUID(actor["id"])
                except Exception:
                    actor_uuid = None

            can_edit = _is_senior(actor)

            if not can_edit:
                # Subordinate officers require an active grant issued by a Senior Officer
                try:
                    from sqlalchemy import or_
                    grant_stmt = (
                        select(ComplaintEditGrant)
                        .outerjoin(User, ComplaintEditGrant.granted_to_user_id == User.user_id)
                        .where(
                            and_(
                                ComplaintEditGrant.complaint_id == complaint.complaint_id,
                                ComplaintEditGrant.is_active == True,
                                or_(
                                    ComplaintEditGrant.granted_to_user_id == actor_uuid if actor_uuid else False,
                                    User.kgid_number == actor_badge if actor_badge else False
                                )
                            )
                        )
                    )
                    grant_res = await session.execute(grant_stmt)
                    grant = grant_res.scalar_one_or_none()
                    can_edit = grant is not None
                except Exception as ge:
                    logger.warning("Grant check error", exc_info=True)
                    can_edit = False

            if not can_edit:
                raise HTTPException(status_code=403, detail="You do not have permission to edit this case. Access has been revoked or requires senior officer authorization.")

            # Compute field-level diff
            fields_changed = []
            for payload_key, (db_attr, label) in EDITABLE_FIELDS_MAP.items():
                if payload_key in payload:
                    old_val = str(getattr(complaint, db_attr) or "")
                    new_val = str(payload[payload_key] or "")
                    if old_val != new_val:
                        fields_changed.append({
                            "field": db_attr,
                            "label": label,
                            "old_value": old_val,
                            "new_value": new_val
                        })
                    setattr(complaint, db_attr, payload[payload_key])

            if not fields_changed:
                return {"status": "no_changes", "message": "No fields were modified."}

            complaint.updated_at = now_ist_naive()
            await session.flush()

            # Resolve editor user_id
            editor_uuid = None
            try:
                editor_uuid = uuid.UUID(actor.get("id", ""))
            except Exception:
                pass

            # Save edit history
            history = ComplaintEditHistory(
                complaint_id=complaint.complaint_id,
                edited_by_user_id=editor_uuid,
                edit_reason=edit_reason,
                fields_changed=fields_changed,
                edited_at=now_ist_naive()
            )
            session.add(history)
            await session.commit()

            return {
                "status": "success",
                "message": f"Case {decoded_ref_no} updated successfully. {len(fields_changed)} field(s) changed.",
                "fieldsChanged": len(fields_changed)
            }
    except HTTPException:
        raise
    except Exception as e:
        logger.error("Update case DB error", exc_info=True)
        raise HTTPException(status_code=500, detail="Failed to update case in database.")








@router.delete("/api/cases/{case_ref_no:path}")
async def api_delete_case(request: Request, case_ref_no: str):
    """Deletes complaint record from PostgreSQL and purges all physical audio and evidence files from disk."""
    actor = get_current_user_from_req(request)
    if not actor or not _is_senior(actor):
        raise HTTPException(
            status_code=403,
            detail="Permission Denied: Only Senior Officers (Sub-Inspector, Inspector, SHO) can delete complaint records."
        )
    decoded_ref_no = urllib.parse.unquote(case_ref_no)
    if HAS_DB:
        try:
            async with AsyncSessionLocal() as session:
                res = await session.execute(select(Complaint).where(Complaint.complaint_reference_number == decoded_ref_no))
                complaint = res.scalar_one_or_none()
                
                if complaint:
                    # 1. Purge physical audio file (GCS Cloud + Local Disk)
                    if complaint.cleaned_audio_path:
                        StorageManager.delete_file(complaint.cleaned_audio_path)

                    # 2. Purge physical supporting document files (images, videos, PDFs, audio - GCS Cloud + Local Disk)
                    if complaint.supporting_documents and isinstance(complaint.supporting_documents, list):
                        for doc in complaint.supporting_documents:
                            doc_uri = (doc.get("uri") or doc.get("path") or doc.get("url") or doc.get("fileUrl")) if isinstance(doc, dict) else str(doc)
                            if doc_uri:
                                StorageManager.delete_file(doc_uri)

                    # 3. Delete database complaint row (Cascades child records automatically)
                    actor = get_current_user_from_req(request)
                    await session.delete(complaint)
                    await session.commit()
                    logger.info("Case and physical files purged", extra={"case_ref": decoded_ref_no})
                    return {"status": "success", "message": f"Case {decoded_ref_no} and associated physical files deleted"}
                else:
                    logger.info("Case delete requested for non-existent or already purged record", extra={"case_ref": decoded_ref_no})
                    return {"status": "success", "message": f"Case {decoded_ref_no} already deleted"}
        except HTTPException:
            raise
        except Exception as e:
            logger.error("Delete case DB error", exc_info=True)
            raise HTTPException(status_code=500, detail="Failed to delete case record from database.")

    raise HTTPException(status_code=500, detail="Database session not active.")




# --- USERS MANAGEMENT ENDPOINTS ---

@router.get("/api/users")
async def api_get_users(request: Request):
    user = get_current_user_from_req(request)
    if HAS_DB:
        try:
            async with AsyncSessionLocal() as session:
                stmt = select(User).where(User.role == "officer")
                if user and user.get("stationCode"):
                    st_res = await session.execute(select(PoliceStation).where(PoliceStation.station_code == user["stationCode"]))
                    station = st_res.scalar_one_or_none()
                    if station:
                        stmt = stmt.where(User.station_id == station.station_id)
                        
                res = await session.execute(stmt)
                db_users = res.scalars().all()
                
                mapped_users = []
                for u in db_users:
                    mapped_users.append({
                        "id": str(u.user_id),
                        "name": u.full_name,
                        "kgidNumber": u.kgid_number,
                        "kgidNumber": u.kgid_number,
                        "designation": u.designation,
                        "email": u.email or "",
                        "mobileNumber": u.mobile_number or "",
                        "role": u.role,
                        "stationCode": user.get("stationCode") if user else "",
                        "status": u.status
                    })
                return {"status": "success", "users": mapped_users}
        except Exception as e:
            logger.error("Get users DB error", exc_info=True)

    return {"status": "success", "users": []}


# --- DEVELOPER PROVISIONING ENDPOINTS ---

@router.post("/api/developer/stations")
async def api_create_station_and_si(request: Request, payload: dict):
    """Developer endpoint: Provisions a new Police Station + initial Station Inspector (SI)."""
    user = get_current_user_from_req(request)
    if not user or user.get("role") != "developer":
        raise HTTPException(status_code=403, detail="Developer access required.")
        
    if HAS_DB:
        try:
            async with AsyncSessionLocal() as session:
                st_code = payload.get("stationCode")
                st_name = payload.get("stationName")
                district = payload.get("district")
                si_badge_id = payload.get("siKgidNumber")
                si_name = payload.get("siName")
                si_password = payload.get("siPassword")

                if not all([st_code, st_name, district, si_badge_id, si_name, si_password]):
                    raise HTTPException(status_code=400, detail="Missing required station or SI payload fields.")

                # 1. Pre-validation: Check for Duplicate Station Code
                st_res = await session.execute(select(PoliceStation).where(PoliceStation.station_code == st_code))
                existing_st = st_res.scalars().first()
                if existing_st:
                    raise HTTPException(
                        status_code=400,
                        detail=f"Police Station Code '{st_code}' is already registered to station '{existing_st.station_name}' in the system database."
                    )

                # 2. Pre-validation: Check for Duplicate KGID / Police ID (Irrespective of Station)
                si_res = await session.execute(select(User).where(User.kgid_number == si_badge_id))
                existing_si = si_res.scalars().first()
                if existing_si:
                    raise HTTPException(
                        status_code=400,
                        detail=f"KGID / Police ID '{si_badge_id}' is already registered to officer '{existing_si.full_name}' ({existing_si.designation}). An officer cannot be registered under a duplicate KGID."
                    )

                # 3. Pre-validation: Check for Duplicate Email
                si_email = payload.get("siEmail")
                if si_email:
                    email_res = await session.execute(select(User).where(User.email == si_email))
                    existing_email = email_res.scalars().first()
                    if existing_email:
                        raise HTTPException(
                            status_code=400,
                            detail=f"Official Email ID '{si_email}' is already registered to officer '{existing_email.full_name}' (KGID: {existing_email.kgid_number})."
                        )

                # 4. Pre-validation: Check for Duplicate Mobile Number
                si_mobile = payload.get("siMobileNumber")
                if si_mobile:
                    mobile_res = await session.execute(select(User).where(User.mobile_number == si_mobile))
                    existing_mobile = mobile_res.scalars().first()
                    if existing_mobile:
                        raise HTTPException(
                            status_code=400,
                            detail=f"Official Mobile Number '{si_mobile}' is already linked to officer '{existing_mobile.full_name}' (KGID: {existing_mobile.kgid_number})."
                        )

                # 5. Create Station and Provision SI Account
                station = PoliceStation(
                    station_code=st_code,
                    station_name=st_name,
                    district=district,
                    address=payload.get("address", ""),
                    contact_number=payload.get("contactNumber", "")
                )
                session.add(station)
                await session.commit()
                await session.refresh(station)

                from app.core.security import hash_password
                si_user = User(
                    station_id=station.station_id,
                    kgid_number=si_badge_id,
                    full_name=si_name,
                    designation=payload.get("siDesignation", "Sub-Inspector"),
                    email=si_email,
                    mobile_number=si_mobile,
                    password_hash=hash_password(si_password),
                    role="system_admin",
                    status="pending_verification",
                    is_email_verified=False,
                    is_mobile_verified=False
                )
                session.add(si_user)
                await session.commit()

                return {
                    "status": "success",
                    "message": f"Police Station '{st_name}' ({st_code}) and Station Inspector '{si_name}' (KGID: {si_badge_id}) provisioned successfully.",
                    "stationCode": st_code,
                    "siKgidNumber": si_badge_id
                }
        except HTTPException:
            raise
        except Exception as e:
            import traceback
            traceback.print_exc()
            logger.error("Developer provisioning DB error", exc_info=True)
            err_str = str(e).lower()
            if "users_email_key" in err_str or "email" in err_str:
                raise HTTPException(
                    status_code=400,
                    detail=f"Email ID '{payload.get('siEmail')}' is already registered to another officer account in the database."
                )
            elif "users_kgid_number_key" in err_str or "kgid_number" in err_str:
                raise HTTPException(
                    status_code=400,
                    detail=f"Admin KGID Number '{payload.get('siKgidNumber')}' is already registered to another officer in the system."
                )
            elif "police_stations_station_code_key" in err_str or "station_code" in err_str:
                raise HTTPException(
                    status_code=400,
                    detail=f"Police Station Code '{payload.get('stationCode')}' is already registered in the system database."
                )
            elif "users_mobile_number_key" in err_str or "mobile_number" in err_str:
                raise HTTPException(
                    status_code=400,
                    detail=f"Official Mobile Number '{payload.get('siMobileNumber')}' is already linked to another officer account."
                )
            else:
                clean_detail = str(e).split("\n")[0]
                if "DETAIL:" in str(e):
                    clean_detail = str(e).split("DETAIL:")[1].split("[SQL:")[0].strip()
                raise HTTPException(status_code=400, detail=f"Provisioning failed: {clean_detail}")


    raise HTTPException(status_code=500, detail="Database session not active.")


@router.get("/api/developer/stations")

async def api_get_developer_stations(request: Request):
    """Developer endpoint: Returns all provisioned Police Stations, their SI admin info, and case counts."""
    user = get_current_user_from_req(request)
    if not user or user.get("role") != "developer":
        raise HTTPException(status_code=403, detail="Developer access required.")
        
    if HAS_DB:
        try:
            async with AsyncSessionLocal() as session:
                st_res = await session.execute(select(PoliceStation).order_by(PoliceStation.created_at.desc()))
                stations = st_res.scalars().all()
                
                # Bulk fetch all users and group by station_id to prevent N+1 query degradation
                users_res = await session.execute(select(User))
                all_users = users_res.scalars().all()
                users_by_station = {}
                for u in all_users:
                    if u.station_id:
                        users_by_station.setdefault(str(u.station_id), []).append(u)

                # Bulk fetch complaint counts grouped by station_id
                counts_res = await session.execute(
                    select(Complaint.police_station_id, func.count(Complaint.complaint_id))
                    .group_by(Complaint.police_station_id)
                )
                counts_by_station = {str(st_id): cnt for st_id, cnt in counts_res.all() if st_id}

                station_list = []
                for st in stations:
                    st_users = users_by_station.get(str(st.station_id), [])
                    si_users = [u for u in st_users if u.role == "system_admin"]
                    sub_users = [u for u in st_users if u.role == "officer"]

                    mapped_sis = [{
                        "fullName": u.full_name,
                        "kgidNumber": u.kgid_number,
                        "kgidNumber": u.kgid_number,
                        "designation": u.designation,
                        "email": u.email or "",
                        "mobileNumber": u.mobile_number or ""
                    } for u in si_users]

                    mapped_subs = [{
                        "id": str(u.user_id),
                        "fullName": u.full_name,
                        "kgidNumber": u.kgid_number,
                        "kgidNumber": u.kgid_number,
                        "designation": u.designation,
                        "email": u.email or "",
                        "mobileNumber": u.mobile_number or "",
                        "status": u.status
                    } for u in sub_users]

                    cases_count = counts_by_station.get(str(st.station_id), 0)

                    station_list.append({
                        "stationId": str(st.station_id),
                        "stationCode": st.station_code,
                        "stationName": st.station_name,
                        "district": st.district,
                        "address": st.address or "",
                        "contactNumber": st.contact_number or "",
                        "adminInfo": mapped_sis[0] if mapped_sis else None,
                        "allAdmins": mapped_sis,
                        "subordinates": mapped_subs,
                        "casesCount": cases_count
                    })

                return {"status": "success", "stations": station_list}
        except Exception as e:
            logger.error("Get developer stations DB error", exc_info=True)
            raise HTTPException(status_code=500, detail="Failed to fetch developer stations.")

    return {"status": "success", "stations": []}


@router.post("/api/developer/subordinates")
async def api_create_developer_subordinate(request: Request, payload: dict):
    """Developer endpoint: Adds a subordinate officer to any target Police Station."""
    user = get_current_user_from_req(request)
    if not user or user.get("role") != "developer":
        raise HTTPException(status_code=403, detail="Developer access required.")
        
    if HAS_DB:
        try:
            async with AsyncSessionLocal() as session:
                st_code = payload.get("stationCode")
                st_res = await session.execute(select(PoliceStation).where(PoliceStation.station_code == st_code))
                station = st_res.scalar_one_or_none()
                if not station:
                    raise HTTPException(status_code=404, detail="Police Station not found.")

                from app.core.security import hash_password
                raw_password = payload.get("password")
                kgid_number = payload.get("kgidNumber")
                full_name = payload.get("fullName")

                if not all([raw_password, kgid_number, full_name]):
                    raise HTTPException(status_code=400, detail="Missing required kgidNumber, fullName, or password.")

                new_user = User(
                    station_id=station.station_id,
                    kgid_number=kgid_number,
                    full_name=full_name,
                    designation=payload.get("designation", "Constable"),
                    email=payload.get("email"),
                    mobile_number=payload.get("mobileNumber"),
                    password_hash=hash_password(raw_password),
                    role="officer",
                    status="pending_verification",
                    is_email_verified=False,
                    is_mobile_verified=False
                )
                session.add(new_user)
                await session.commit()
                return {"status": "success", "message": f"Subordinate officer {full_name} added to station {st_code} successfully."}
        except HTTPException:
            raise
        except Exception as e:
            logger.error("Create subordinate DB error", exc_info=True)
            raise HTTPException(status_code=500, detail="Failed to create subordinate officer.")

    raise HTTPException(status_code=500, detail="Database session not active.")



@router.delete("/api/developer/stations/{station_code}")
async def api_delete_developer_station(request: Request, station_code: str):
    """Developer endpoint: Deletes a station and its associated officers/cases."""
    user = get_current_user_from_req(request)
    if not user or user.get("role") != "developer":
        raise HTTPException(status_code=403, detail="Developer access required.")
        
    if HAS_DB:
        try:
            async with AsyncSessionLocal() as session:
                st_res = await session.execute(select(PoliceStation).where(PoliceStation.station_code == station_code))
                station = st_res.scalar_one_or_none()
                if station:
                    # Delete complaints
                    await session.execute(delete(Complaint).where(Complaint.police_station_id == station.station_id))
                    # Delete users for station (except developer)
                    await session.execute(delete(User).where(User.station_id == station.station_id, User.role != "developer"))
                    # Delete station
                    await session.delete(station)
                    await session.commit()
                    return {"status": "success", "message": f"Police Station {station_code} deleted successfully."}
                raise HTTPException(status_code=404, detail="Station not found.")
        except Exception as e:
            logger.error("Delete station DB error", exc_info=True)
            raise HTTPException(status_code=500, detail="Failed to delete station profile.")

    return {"status": "success", "message": f"Station {station_code} deleted."}


@router.put("/api/developer/stations/{station_code}")

async def api_update_developer_station(request: Request, station_code: str, payload: dict):
    """Developer endpoint: Updates station metadata and its assigned SI Admin details."""
    user = get_current_user_from_req(request)
    if not user or user.get("role") != "developer":
        raise HTTPException(status_code=403, detail="Developer access required.")
        
    if HAS_DB:
        try:
            async with AsyncSessionLocal() as session:
                st_res = await session.execute(select(PoliceStation).where(PoliceStation.station_code == station_code))
                station = st_res.scalar_one_or_none()
                if not station:
                    raise HTTPException(status_code=404, detail="Station not found.")

                # Update Station metadata
                if "stationName" in payload and payload["stationName"]:
                    station.station_name = payload["stationName"]
                if "district" in payload and payload["district"]:
                    station.district = payload["district"]
                if "address" in payload:
                    station.address = payload["address"]
                if "contactNumber" in payload:
                    station.contact_number = payload["contactNumber"]

                # Update assigned SI Admin details if provided
                admin_data = payload.get("adminInfo")
                if admin_data and isinstance(admin_data, dict):
                    si_res = await session.execute(
                        select(User).where(
                            User.station_id == station.station_id,
                            User.role == "system_admin"
                        )
                    )
                    si_user = si_res.scalar_one_or_none()
                    if si_user:
                        if "fullName" in admin_data and admin_data["fullName"]:
                            si_user.full_name = admin_data["fullName"]
                        if "designation" in admin_data and admin_data["designation"]:
                            si_user.designation = admin_data["designation"]
                        if "email" in admin_data:
                            si_user.email = admin_data["email"]
                        if "mobileNumber" in admin_data:
                            si_user.mobile_number = admin_data["mobileNumber"]
                        if "password" in admin_data and admin_data["password"]:
                            from app.core.security import hash_password
                            si_user.password_hash = hash_password(admin_data["password"])

                await session.commit()
                return {"status": "success", "message": f"Police Station {station_code} and SI Admin details updated successfully."}
        except HTTPException:
            raise
        except Exception as e:
            logger.error("Update station DB error", exc_info=True)
            raise HTTPException(status_code=500, detail="Failed to update station and admin details.")

    raise HTTPException(status_code=500, detail="Database session not active.")


@router.post("/api/auth/register")
async def api_register_officer(request: Request, payload: dict):
    user = get_current_user_from_req(request)
    if not user or user.get("role") not in ("developer", "system_admin"):
        raise HTTPException(status_code=403, detail="Only System Admin or Developer can register officer accounts.")
    if HAS_DB:
        try:
            async with AsyncSessionLocal() as session:
                target_st_code = user.get("stationCode") if user else payload.get("stationCode")
                st_res = await session.execute(select(PoliceStation).where(PoliceStation.station_code == target_st_code))
                station = st_res.scalar_one_or_none()
                if not station:
                    st_res = await session.execute(select(PoliceStation).limit(1))
                    station = st_res.scalar_one_or_none()
                
                from app.core.security import hash_password
                raw_password = payload.get("password")
                if not raw_password:
                    raise HTTPException(status_code=400, detail="Password is required for registration")
                    
                new_user = User(
                    station_id=station.station_id if station else None,
                    kgid_number=payload.get("kgidNumber"),
                    full_name=payload.get("fullName"),
                    designation=payload.get("designation"),
                    email=payload.get("email"),
                    mobile_number=payload.get("mobileNumber"),
                    password_hash=hash_password(raw_password),
                    role=payload.get("role", "officer"),
                    status="pending_verification",
                    is_email_verified=False,
                    is_mobile_verified=False
                )
                session.add(new_user)
                await session.commit()
                return {"status": "success", "message": "Officer account registered successfully."}
        except Exception as e:
            logger.error("Register officer DB error", exc_info=True)
            raise HTTPException(status_code=500, detail="Failed to register officer in database.")

    raise HTTPException(status_code=500, detail="Database session not active.")


@router.put("/api/users/{kgid_number}/status")
async def api_update_user_status(kgid_number: str, payload: dict, request: Request):
    actor = get_current_user_from_req(request)
    if not actor:
        raise HTTPException(status_code=401, detail="Unauthorized")
    if actor.get("role") not in ("developer", "system_admin"):
        raise HTTPException(status_code=403, detail="Only system admin or developer can update user status.")
    if HAS_DB:
        try:
            async with AsyncSessionLocal() as session:
                res = await session.execute(select(User).where(User.kgid_number == kgid_number))
                target_user = res.scalar_one_or_none()
                if target_user:
                    target_user.status = payload.get("status", "active")
                    await session.commit()
                    return {"status": "success", "message": f"User status updated to {target_user.status}."}
                raise HTTPException(status_code=404, detail="User not found.")
        except HTTPException:
            raise
        except Exception as e:
            logger.error("Update user status DB error", exc_info=True)
            raise HTTPException(status_code=500, detail="Failed to update user status in database.")

    raise HTTPException(status_code=500, detail="Database session not active.")

@router.put("/api/users/{kgid_number}/password")
async def api_reset_user_password(kgid_number: str, payload: dict, request: Request):
    actor = get_current_user_from_req(request)
    if not actor:
        raise HTTPException(status_code=401, detail="Unauthorized")
    # Officers may only reset their own password; admins/developers can reset anyone's
    if actor.get("role") not in ("developer", "system_admin") and actor.get("kgidNumber") != kgid_number:
        raise HTTPException(status_code=403, detail="You do not have permission to reset another officer's password.")
    if HAS_DB:
        try:
            async with AsyncSessionLocal() as session:
                res = await session.execute(select(User).where(User.kgid_number == kgid_number))
                target_user = res.scalar_one_or_none()
                if target_user and payload.get("password"):
                    from app.core.security import hash_password
                    target_user.password_hash = hash_password(payload["password"])
                    await session.commit()
                    return {"status": "success", "message": "User password reset successfully."}
                raise HTTPException(status_code=404, detail="User not found or missing password.")
        except HTTPException:
            raise
        except Exception as e:
            logger.error("Reset password DB error", exc_info=True)
            raise HTTPException(status_code=500, detail="Failed to reset password in database.")

    raise HTTPException(status_code=500, detail="Database session not active.")

@router.delete("/api/users/{kgid_number}")
async def api_delete_user(kgid_number: str, request: Request):
    actor = get_current_user_from_req(request)
    if not actor:
        raise HTTPException(status_code=401, detail="Unauthorized")
    if actor.get("role") not in ("developer", "system_admin"):
        raise HTTPException(status_code=403, detail="Only system admin or developer can delete officers.")
    if HAS_DB:
        try:
            async with AsyncSessionLocal() as session:
                res = await session.execute(select(User).where(User.kgid_number == kgid_number))
                target_user = res.scalar_one_or_none()
                deleted_name = target_user.full_name if target_user else kgid_number
                await session.execute(delete(User).where(User.kgid_number == kgid_number))
                await session.commit()
                return {"status": "success", "message": f"User {kgid_number} deleted."}
        except Exception as e:
            logger.error("Delete user DB error", exc_info=True)
            raise HTTPException(status_code=500, detail="Failed to delete user from database.")

    raise HTTPException(status_code=500, detail="Database session not active.")

@router.put("/api/users/{kgid_number}")
async def api_update_user_details(kgid_number: str, payload: dict, request: Request):
    """Updates officer details (FullName, Designation, Email, MobileNumber, and optional Password). Requires authorization."""
    actor = get_current_user_from_req(request)
    if not actor:
        raise HTTPException(status_code=401, detail="Unauthorized.")
    if actor.get("role") not in ("developer", "system_admin") and actor.get("kgidNumber") != kgid_number:
        raise HTTPException(status_code=403, detail="You do not have permission to update another officer's details.")
    if HAS_DB:
        try:
            async with AsyncSessionLocal() as session:
                res = await session.execute(select(User).where(User.kgid_number == kgid_number))
                target_user = res.scalar_one_or_none()
                if not target_user:
                    raise HTTPException(status_code=404, detail="Officer user not found.")
                
                if "fullName" in payload and payload["fullName"]:
                    target_user.full_name = payload["fullName"]
                if "designation" in payload and payload["designation"]:
                    target_user.designation = payload["designation"]
                if "email" in payload:
                    target_user.email = payload["email"]
                if "mobileNumber" in payload:
                    target_user.mobile_number = payload["mobileNumber"]
                if "password" in payload and payload["password"]:
                    from app.core.security import hash_password
                    target_user.password_hash = hash_password(payload["password"])
                
                await session.commit()
                return {"status": "success", "message": f"Officer {target_user.full_name} details updated successfully."}
        except HTTPException:
            raise
        except Exception as e:
            logger.error("Update user details DB error", exc_info=True)
            raise HTTPException(status_code=500, detail="Failed to update officer details in database.")

    raise HTTPException(status_code=500, detail="Database session not active.")





# ─────────────────────────────────────────────────────────────────────────────
# ROLE PERMISSIONS — GET/PUT /api/role-permissions
# Developer: view + edit. System Admin: view only.
# ─────────────────────────────────────────────────────────────────────────────
@router.get("/api/role-permissions")
async def api_get_role_permissions(request: Request):
    user = get_current_user_from_req(request)
    if not user:
        raise HTTPException(status_code=401, detail="Unauthorized")
    role = user.get("role", "")
    if role not in ("developer", "system_admin"):
        raise HTTPException(status_code=403, detail="Access denied.")

    if HAS_DB:
        try:
            async with AsyncSessionLocal() as session:
                res = await session.execute(select(RolePermission).order_by(RolePermission.role, RolePermission.module_name))
                perms = res.scalars().all()
                return {
                    "status": "success",
                    "permissions": [
                        {
                            "permission_id": str(p.permission_id),
                            "role": p.role,
                            "module_name": p.module_name,
                            "can_create": p.can_create,
                            "can_view": p.can_view,
                            "can_update": p.can_update,
                            "can_delete": p.can_delete,
                            "can_approve": p.can_approve
                        }
                        for p in perms
                    ]
                }
        except Exception as e:
            logger.error("Role permissions error", exc_info=True)
            raise HTTPException(status_code=500, detail="Failed to fetch role permissions.")
    return {"status": "success", "permissions": []}


@router.put("/api/role-permissions/{permission_id}")
async def api_update_role_permission(permission_id: str, payload: dict, request: Request):
    """Developer only: update a single permission row."""
    user = get_current_user_from_req(request)
    if not user or user.get("role") != "developer":
        raise HTTPException(status_code=403, detail="Only Developer can modify role permissions.")
    if HAS_DB:
        try:
            async with AsyncSessionLocal() as session:
                res = await session.execute(select(RolePermission).where(RolePermission.permission_id == uuid.UUID(permission_id)))
                perm = res.scalar_one_or_none()
                if not perm:
                    raise HTTPException(status_code=404, detail="Permission not found.")
                if "can_create" in payload: perm.can_create = payload["can_create"]
                if "can_view"   in payload: perm.can_view   = payload["can_view"]
                if "can_update" in payload: perm.can_update = payload["can_update"]
                if "can_delete" in payload: perm.can_delete = payload["can_delete"]
                if "can_approve"in payload: perm.can_approve= payload["can_approve"]
                await session.commit()
                return {"status": "success", "message": "Permission updated."}
        except HTTPException:
            raise
        except Exception as e:
            logger.error("Update permission error", exc_info=True)
            raise HTTPException(status_code=500, detail="Failed to update permission.")
    raise HTTPException(status_code=500, detail="Database session not active.")


# ─────────────────────────────────────────────────────────────────────────────
# DASHBOARD STATS — GET /api/dashboard/stats
# All roles can view (scoped by station for SI and officer)
# ─────────────────────────────────────────────────────────────────────────────
@router.get("/api/dashboard/stats")
async def api_get_dashboard_stats(request: Request):
    user = get_current_user_from_req(request)
    if not user:
        raise HTTPException(status_code=401, detail="Unauthorized")
    role = user.get("role", "")

    if HAS_DB:
        try:
            async with AsyncSessionLocal() as session:
                # Get station if applicable
                station = None
                if user.get("stationCode"):
                    st_res = await session.execute(select(PoliceStation).where(PoliceStation.station_code == user["stationCode"]))
                    station = st_res.scalar_one_or_none()

                station_id = station.station_id if station else None

                # Compute live stats from DB
                base_filter = Complaint.police_station_id == station_id if station_id else True
                total = (await session.execute(select(func.count(Complaint.complaint_id)).where(base_filter))).scalar() or 0
                pending = (await session.execute(select(func.count(Complaint.complaint_id)).where(base_filter).where(Complaint.complaint_status == "Pending Review"))).scalar() or 0
                registered = (await session.execute(select(func.count(Complaint.complaint_id)).where(base_filter).where(Complaint.complaint_status == "Registered"))).scalar() or 0
                draft = (await session.execute(select(func.count(Complaint.complaint_id)).where(base_filter).where(Complaint.complaint_status == "Draft"))).scalar() or 0

                # Officers at station
                officer_filter = User.station_id == station_id if station_id else True
                officers = (await session.execute(select(func.count(User.user_id)).where(User.role == "officer").where(officer_filter))).scalar() or 0

                # Upsert stats into dashboard_statistics table
                stats_res = await session.execute(select(DashboardStatistics).where(DashboardStatistics.station_id == station_id))
                stats_row = stats_res.scalar_one_or_none()
                if not stats_row:
                    stats_row = DashboardStatistics(station_id=station_id)
                    session.add(stats_row)
                stats_row.total_complaints      = total
                stats_row.pending_complaints     = pending
                stats_row.registered_complaints  = registered
                stats_row.draft_complaints       = draft
                stats_row.total_officers         = officers
                stats_row.updated_at             = now_ist_naive()
                await session.commit()

                return {
                    "status": "success",
                    "stats": {
                        "total_complaints":     total,
                        "pending_complaints":   pending,
                        "registered_complaints":registered,
                        "draft_complaints":     draft,
                        "total_officers":       officers,
                        "station":              user.get("station", ""),
                        "updated_at": format_ist(stats_row.updated_at) if stats_row.updated_at else None
                    }
                }
        except Exception as e:
            logger.error("Dashboard stats error", exc_info=True)
            raise HTTPException(status_code=500, detail="Failed to fetch dashboard stats.")
    return {"status": "success", "stats": {}}
