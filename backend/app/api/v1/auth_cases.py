import os
import re
import time
import json
import uuid
import io
import logging
import hashlib
import httpx
from datetime import datetime, timezone
import urllib.parse

logger = logging.getLogger("kavachai.auth_cases")

from app.core.timezone import format_ist, format_ist_date, format_ist_stamp, now_ist, now_ist_naive, now_display, format_display, format_display_date

from fastapi import APIRouter, HTTPException, Request, File, UploadFile, Form, Body
from fastapi.responses import FileResponse, StreamingResponse
from pydantic import BaseModel
from typing import Optional

try:
    from sqlalchemy import select, func, delete, and_, case
    from app.core.database import AsyncSessionLocal
    from app.models.models import PoliceStation, User, Complaint, RolePermission, DashboardStatistics, AuditLog
    from app.core.reference_generator import generate_official_complaint_number
    from app.core.station_isolation import (
        resolve_user_station_context,
        is_record_in_station,
        build_station_query_filter,
        register_media_station_file,
    )
    HAS_DB = True
except ImportError:
    HAS_DB = False

from app.core.config import settings
from app.core.storage import StorageManager

router = APIRouter(tags=["Authentication & Case Management"])



def get_current_user_from_req(request: Request, allow_query_token: bool = True) -> Optional[dict]:
    auth_header = request.headers.get("Authorization")
    token = None
    if auth_header and auth_header.startswith("Bearer "):
        token = auth_header.split(" ")[1].strip()
    elif request.cookies.get("kavach_token") or request.cookies.get("token"):
        token = request.cookies.get("kavach_token") or request.cookies.get("token")
    elif allow_query_token:
        # Permitted for HTML5 <audio>, <img>, <video>, and browser media streaming elements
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
    badge = (user_dict.get("kgidNumber") if user_dict else None) or (payload_dict.get("receivingOfficerKgid") if payload_dict else None)
    if badge:
        res = await session.execute(select(User).where(User.kgid_number == badge))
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


def normalize_case_supporting_documents(raw_files):
    """
    Normalizes supporting documents list:
    - Deduplicates by (name, size)
    - Rewrites any raw gs:// or legacy file paths to /api/cases/evidence/<safe_name>
    """
    if not raw_files:
        return []
    seen_keys = set()
    deduped_files = []
    for f in raw_files:
        if isinstance(f, dict):
            f_copy = dict(f)
            raw_u = f_copy.get("url") or f_copy.get("uri") or f_copy.get("file_url") or f_copy.get("path") or ""
            if raw_u:
                safe_fname = os.path.basename(str(raw_u).split("?")[0])
                if safe_fname:
                    evidence_url = f"/api/cases/evidence/{safe_fname}"
                    f_copy["url"] = evidence_url
                    f_copy["file_url"] = evidence_url
                    f_copy["path"] = evidence_url
            key = (f_copy.get("name", ""), f_copy.get("size", 0))
            if key not in seen_keys:
                seen_keys.add(key)
                deduped_files.append(f_copy)
        else:
            raw_str = str(f)
            safe_fname = os.path.basename(raw_str.split("?")[0])
            url_val = f"/api/cases/evidence/{safe_fname}" if safe_fname else raw_str
            item = {"name": safe_fname or raw_str, "url": url_val, "category": "documents"}
            key = raw_str
            if key not in seen_keys:
                seen_keys.add(key)
                deduped_files.append(item)
    return deduped_files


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
                    select(User).where(User.kgid_number == payload.kgidNumber)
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
                        st_circle = ""
                        if user.station_id:
                            st_res = await session.execute(select(PoliceStation).where(PoliceStation.station_id == user.station_id))
                            st_obj = st_res.scalar_one_or_none()
                            if st_obj:
                                st_name = st_obj.station_name
                                st_code = st_obj.station_code
                                st_district = st_obj.district
                                st_circle = st_obj.circle_sub_division or ""

                        user_payload = {
                            "id": str(user.user_id),
                            "user_id": str(user.user_id),
                            "name": user.full_name,
                            "nameKn": user.full_name,
                            "kgidNumber": user.kgid_number,
                            "role": user.role,
                            "designation": user.designation,
                            "designationKn": user.designation,
                            "mobileNumber": user.mobile_number or "",
                            "isMobileVerified": user.is_mobile_verified if user.is_mobile_verified is not None else False,
                            "station_id": str(user.station_id) if user.station_id else "",
                            "station": st_name,
                            "stationKn": st_name,
                            "stationCode": st_code,
                            "district": st_district,
                            "districtKn": st_district,
                            "circleSubDivision": st_circle
                        }

                        token = create_access_token(str(user.user_id), user_payload, settings.SECRET_KEY)
                        from fastapi.responses import JSONResponse
                        is_prod = getattr(settings, "is_production", False) or (getattr(settings, "ENVIRONMENT", "").lower() == "production")
                        response = JSONResponse({"status": "success", "token": token, "user": user_payload})
                        # Secure session cookie attributes (BUG-10)
                        response.set_cookie(
                            key="kavach_token",
                            value=token,
                            httponly=True,
                            samesite="lax",
                            secure=is_prod,
                            max_age=86400
                        )
                        logger.info(
                            "Authentication SUCCESS: %s [%s] logged in (Role: %s, Station: %s)",
                            user.full_name,
                            user.kgid_number,
                            user.role,
                            st_name or "Headquarters"
                        )
                        return response


        except Exception as e:
            logger.error("Auth error", exc_info=True)

    logger.warning("Authentication FAILED: Invalid login attempt for KGID '%s'", payload.kgidNumber)
    raise HTTPException(status_code=401, detail="Invalid KGID Number or Password")


@router.get("/api/auth/me")
async def api_me(request: Request):
    user = get_current_user_from_req(request, allow_query_token=False)
    if not user:
        raise HTTPException(status_code=401, detail="Unauthorized")
    return {"status": "success", "user": user}


@router.post("/api/auth/logout")
async def api_logout(request: Request):
    """Logout — revokes the current JWT token across instances/restarts and clears session cookies (BUG-10, BUG-11)."""
    from fastapi.responses import JSONResponse
    # Extract token from Authorization header or cookie
    auth_header = request.headers.get("Authorization")
    token = None
    if auth_header and auth_header.startswith("Bearer "):
        token = auth_header.split(" ")[1].strip()
    if not token:
        # REM-19: Query parameter tokens (?token=...) are rejected
        token = request.cookies.get("kavach_token") or request.cookies.get("token")

    if token:
        try:
            import jwt
            from app.core.security import revoke_token
            # Decode payload (without strict expiry check) to capture JTI for blacklist
            unverified = jwt.decode(token, options={"verify_signature": False, "verify_exp": False})
            jti = unverified.get("jti")
            exp = unverified.get("exp", 0)
            if jti:
                revoke_token(jti, exp)
        except Exception as e:
            logger.warning(f"Logout token revocation error: {e}")

    is_prod = getattr(settings, "is_production", False) or (getattr(settings, "ENVIRONMENT", "").lower() == "production")
    response = JSONResponse({"status": "success", "message": "Logged out successfully."})
    response.delete_cookie(key="kavach_token", httponly=True, samesite="lax", secure=is_prod)
    response.delete_cookie(key="token", httponly=True, samesite="lax", secure=is_prod)
    return response


@router.get("/api/cases")
async def api_get_cases(request: Request):
    user = get_current_user_from_req(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required to access case registry.")
    if HAS_DB:
        try:
            async with AsyncSessionLocal() as session:
                stmt = select(Complaint).order_by(Complaint.created_at.desc())
                
                # Strict station isolation (BUG-12): non-developers must fail closed if station is unassigned/unresolved
                st_ctx = await resolve_user_station_context(user, session)
                if not st_ctx.get("is_unscoped"):
                    if not st_ctx.get("station_ids"):
                        return {"status": "success", "cases": []}
                    stmt = select(Complaint).where(Complaint.police_station_id.in_(list(st_ctx["station_ids"]))).order_by(Complaint.created_at.desc())
                        
                res = await session.execute(stmt)
                complaints = res.scalars().all()

                # ── Batch-load all stations and officers in 2 queries (eliminates N+1) ──
                all_station_ids = {c.police_station_id for c in complaints if c.police_station_id}
                all_officer_ids = {c.receiving_officer_id for c in complaints if c.receiving_officer_id}

                station_map = {}
                if all_station_ids:
                    st_batch = await session.execute(select(PoliceStation).where(PoliceStation.station_id.in_(all_station_ids)))
                    for st in st_batch.scalars().all():
                        station_map[st.station_id] = st

                officer_map = {}
                if all_officer_ids:
                    off_batch = await session.execute(select(User).where(User.user_id.in_(all_officer_ids)))
                    for off in off_batch.scalars().all():
                        officer_map[off.user_id] = off

                case_list = []
                for c in complaints:
                    st_code = user.get("stationCode", "") if user else ""
                    st_name = ""
                    st_district = ""
                    if c.police_station_id and c.police_station_id in station_map:
                        st_obj2 = station_map[c.police_station_id]
                        st_code = st_obj2.station_code
                        st_name = st_obj2.station_name or ""
                        st_district = st_obj2.district or ""

                    # Fetch officer details from batch-loaded map
                    off_name = ""
                    off_badge = ""
                    off_desig = ""
                    if c.receiving_officer_id and c.receiving_officer_id in officer_map:
                        off_obj = officer_map[c.receiving_officer_id]
                        off_name = off_obj.full_name or ""
                        off_badge = off_obj.kgid_number or ""
                        off_desig = off_obj.designation or ""

                    if not off_name:
                        off_name = "Station Duty Officer"
                        off_badge = "N/A"
                        off_desig = "Duty Officer"

                    # Deduplicate supporting_documents by (name, size) and normalize evidence streaming URLs
                    deduped_files = normalize_case_supporting_documents(c.supporting_documents)

                    # No edits permitted; default empty metadata for backward compatibility
                    last_edit_name  = ""
                    last_edit_badge = ""
                    last_edit_at    = ""
                    last_edit_reason = ""

                    # Derive incident nature category for reporting
                    txt_combined = f"{c.act_and_section or ''} {c.fir_contents or ''} {c.formal_complaint_letter or ''}".lower()
                    derived_nature = "other"
                    if any(k in txt_combined for k in ["theft", "burglary", "robbery", "stolen", "ಕಳ್ಳತನ"]):
                        derived_nature = "theft"
                    elif any(k in txt_combined for k in ["accident", "281", "106", "rash", "collision", "hit and run", "ಅಪಘಾತ", "ವಾಹನ"]):
                        derived_nature = "accident"
                    elif any(k in txt_combined for k in ["assault", "fight", "115", "118", "attack", "ಗಾಯ", "ಹಲ್ಲೆ"]):
                        derived_nature = "assault"
                    elif any(k in txt_combined for k in ["cyber", "fraud", "cheating", "318", "316", "ವಂಚನೆ"]):
                        derived_nature = "fraud"
                    elif any(k in txt_combined for k in ["property", "dispute", "damage", "trespass", "324", "ಆಸ್ತಿ"]):
                        derived_nature = "property"

                    case_list.append({
                        "complaintReferenceNumber": c.complaint_reference_number,
                        "caseRefNo": c.complaint_reference_number,
                        "incidentNature": derived_nature,
                        "nature": derived_nature,
                        "complainantName": c.complainant_name or "",
                        "fatherHusbandName": c.father_husband_name or "",
                        "complainantAge": c.complainant_age or "",
                        "complainantSex": c.complainant_sex or "",
                        "complainantAddress": c.complainant_address or "",
                        "complainantPhone": c.complainant_phone or "",
                        "complainantOccupation": c.complainant_occupation or "",
                        "complainantReligion": c.complainant_religion or "",
                        "complainantCaste": c.complainant_caste or "",
                        "actAndSection": c.act_and_section or "",
                        "occurrenceFromDate": c.occurrence_from_date or "",
                        "occurrenceFromTime": c.occurrence_from_time or "",
                        "placeOfOccurrence": c.place_of_occurrence or "",
                        "accusedDetails": c.accused_details or [],
                        "victimDetails": c.victim_details or [],
                        "firContents": c.fir_contents or "",
                        "dateOfComplaint": format_display(c.created_at) if c.created_at else now_display(),
                        "status": c.complaint_status,
                        "complaint_status": c.complaint_status,
                        "isDraft": str(c.complaint_reference_number or "").startswith("DRAFT-") or (c.complaint_status or "").lower() != "registered",
                        "is_draft": str(c.complaint_reference_number or "").startswith("DRAFT-") or (c.complaint_status or "").lower() != "registered",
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
            raise HTTPException(status_code=500, detail="Failed to retrieve cases. Please try again later.")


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
                                safe_name = os.path.basename(saved_uri)
                                sha256_hash = hashlib.sha256(ef_bytes).hexdigest()
                                evidence_url = f"/api/cases/evidence/{safe_name}"
                                supporting_docs_from_form.append({
                                    "name": fname,
                                    "filename": fname,
                                    "path": evidence_url,
                                    "file_url": evidence_url,
                                    "url": evidence_url,
                                    "uri": saved_uri,
                                    "category": subfolder,
                                    "type": subfolder,
                                    "size": len(ef_bytes),
                                    "sha256_hash": sha256_hash,
                                    "sha256": sha256_hash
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
                station = None
                if st_code:
                    st_res = await session.execute(select(PoliceStation).where(PoliceStation.station_code == st_code))
                    station = st_res.scalar_one_or_none()

                if not station and user.get("role") != "developer":
                    raise HTTPException(status_code=403, detail="Permission Denied: Officer must belong to a registered police station to create or save drafts.")

                receiving_officer_uuid = await resolve_receiving_officer_id(session, user, payload)

                ref_no = payload.get("complaintReferenceNumber") or payload.get("caseRefNo")
                existing = None
                if ref_no:
                    existing = await find_complaint_by_ref(session, ref_no)

                if existing:
                    status_norm = (existing.complaint_status or "").strip().lower()
                    if status_norm in ["registered", "under_investigation", "closed", "charge_sheeted"]:
                        raise HTTPException(
                            status_code=400,
                            detail="Statutory Prohibition: Formally registered cases cannot be modified or demoted to draft under BNSS / Police Act."
                        )

                if existing and user.get("role") != "developer":
                    if not existing.police_station_id or not station or existing.police_station_id != station.station_id:
                        raise HTTPException(status_code=403, detail="Permission Denied: Cross-station draft modification is forbidden.")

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
                # Section 5: Complainant
                existing.complainant_name = _safe_str(payload.get("complainantName"), 255) or existing.complainant_name
                existing.father_husband_name = _safe_str(payload.get("fatherHusbandName"), 255) or existing.father_husband_name
                existing.complainant_age = _safe_str(payload.get("complainantAge"), 20) or existing.complainant_age
                existing.complainant_sex = _safe_str(payload.get("complainantSex"), 20) or existing.complainant_sex
                existing.complainant_occupation = _safe_str(payload.get("complainantOccupation"), 255) or existing.complainant_occupation
                existing.complainant_religion = _safe_str(payload.get("complainantReligion"), 100) or existing.complainant_religion
                existing.complainant_caste = _safe_str(payload.get("complainantCaste"), 100) or existing.complainant_caste
                existing.complainant_email = _safe_str(payload.get("complainantEmail"), 255) or existing.complainant_email
                existing.complainant_phone = _safe_str(payload.get("complainantPhone"), 50) or existing.complainant_phone
                existing.complainant_nationality = _safe_str(payload.get("complainantNationality"), 100) or existing.complainant_nationality or "India"
                existing.complainant_passport_no = _safe_str(payload.get("complainantPassportNo"), 100) or existing.complainant_passport_no
                existing.complainant_passport_doi = _safe_str(payload.get("complainantPassportDoi"), 50) or existing.complainant_passport_doi
                existing.complainant_address = payload.get("complainantAddress") or existing.complainant_address
                existing.complainant_seen_heard = payload.get("complainantSeenHeard") or existing.complainant_seen_heard
                # Section 2: Act & Section
                existing.act_and_section = payload.get("actAndSection") or existing.act_and_section
                # Section 3: Occurrence
                existing.occurrence_day = _safe_str(payload.get("occurrenceDay"), 20) or existing.occurrence_day
                existing.occurrence_from_date = _safe_str(payload.get("occurrenceFromDate"), 50) or existing.occurrence_from_date
                existing.occurrence_from_time = _safe_str(payload.get("occurrenceFromTime"), 50) or existing.occurrence_from_time
                existing.occurrence_to_date = _safe_str(payload.get("occurrenceToDate"), 50) or existing.occurrence_to_date
                existing.occurrence_to_time = _safe_str(payload.get("occurrenceToTime"), 50) or existing.occurrence_to_time
                existing.info_type = _safe_str(payload.get("infoType"), 20) or existing.info_type
                existing.delay_reason = payload.get("delayReason") or existing.delay_reason
                existing.gd_entry_no_time = _safe_str(payload.get("gdEntryNoTime"), 100) or existing.gd_entry_no_time
                # Section 4: Place
                existing.place_of_occurrence = payload.get("placeOfOccurrence") or existing.place_of_occurrence
                existing.distance_direction_from_ps = _safe_str(payload.get("distanceFromPs"), 255) or existing.distance_direction_from_ps
                existing.village_area = _safe_str(payload.get("villageArea"), 255) or existing.village_area
                existing.beat_name = _safe_str(payload.get("beatName"), 255) or existing.beat_name
                existing.other_ps_jurisdiction = _safe_str(payload.get("otherPsJurisdiction"), 255) or existing.other_ps_jurisdiction
                existing.other_district = _safe_str(payload.get("otherDistrict"), 255) or existing.other_district
                # Section 6-7: Accused & Victims
                if isinstance(payload.get("accusedDetails"), list):
                    existing.accused_details = payload["accusedDetails"]
                if isinstance(payload.get("victimDetails"), list):
                    existing.victim_details = payload["victimDetails"]
                # Section 8: Property
                existing.property_stolen_details = payload.get("propertyStolenDetails") or existing.property_stolen_details
                existing.property_total_value = _safe_str(payload.get("propertyTotalValue"), 100) or existing.property_total_value
                # Section 9-10: Inquest & FIR Contents
                existing.inquest_ud_case_no = _safe_str(payload.get("inquestUdCaseNo"), 255) or existing.inquest_ud_case_no
                existing.fir_contents = payload.get("firContents") or existing.fir_contents
                saved_docs = supporting_docs_from_form or payload.get("files") or payload.get("evidenceFiles") or existing.supporting_documents or []
                existing.supporting_documents = normalize_case_supporting_documents(saved_docs)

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
                    "fatherHusbandName": existing.father_husband_name,
                    "complainantAge": existing.complainant_age,
                    "complainantSex": existing.complainant_sex,
                    "complainantOccupation": existing.complainant_occupation,
                    "complainantReligion": existing.complainant_religion,
                    "complainantCaste": existing.complainant_caste,
                    "complainantEmail": existing.complainant_email,
                    "complainantPhone": existing.complainant_phone,
                    "complainantNationality": existing.complainant_nationality,
                    "complainantPassportNo": existing.complainant_passport_no,
                    "complainantAddress": existing.complainant_address,
                    "complainantSeenHeard": existing.complainant_seen_heard,
                    "actAndSection": existing.act_and_section,
                    "occurrenceDay": existing.occurrence_day,
                    "occurrenceFromDate": existing.occurrence_from_date,
                    "occurrenceFromTime": existing.occurrence_from_time,
                    "occurrenceToDate": existing.occurrence_to_date,
                    "occurrenceToTime": existing.occurrence_to_time,
                    "infoType": existing.info_type,
                    "delayReason": existing.delay_reason,
                    "gdEntryNoTime": existing.gd_entry_no_time,
                    "placeOfOccurrence": existing.place_of_occurrence,
                    "distanceFromPs": existing.distance_direction_from_ps,
                    "villageArea": existing.village_area,
                    "beatName": existing.beat_name,
                    "accusedDetails": existing.accused_details or [],
                    "victimDetails": existing.victim_details or [],
                    "propertyStolenDetails": existing.property_stolen_details,
                    "propertyTotalValue": existing.property_total_value,
                    "firContents": existing.fir_contents
                }
                return {
                    "status": "success",
                    "message": f"Draft saved at Step {existing.draft_step}",
                    "complaintReferenceNumber": existing.complaint_reference_number,
                    "caseRefNo": existing.complaint_reference_number,
                    "draftStep": existing.draft_step,
                    "case": saved_case
                }
        except HTTPException:
            raise
        except Exception as e:
            logger.error("Save draft DB error", exc_info=True)
            raise HTTPException(status_code=500, detail="Failed to save draft in database.")

    raise HTTPException(status_code=500, detail="Database session not active.")


@router.post("/api/cases/upload-evidence")
@router.post("/cases/upload-evidence")
async def api_upload_evidence_file(file: UploadFile = File(...), category: Optional[str] = Form(None), case_ref_no: Optional[str] = Form(None), request: Request = None):
    """
    Saves an evidence file to disk (/storage/media/) immediately on selection
    and returns its permanent storage URI.
    Enforces authentication, 50MB bounded streaming, magic-byte validation, and station scoping (REM-15, REM-10).
    """
    user = get_current_user_from_req(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required to upload evidence.")

    # 1. 50 MB bounded streaming & deep magic-byte validation (REM-15)
    from app.core.evidence_validator import read_and_validate_evidence_upload
    ef_bytes, fname, ext, detected_subfolder = await read_and_validate_evidence_upload(file)

    # 2. Station-tenancy verification if case_ref_no is provided
    from app.core.database import AsyncSessionLocal
    from app.core.station_isolation import (
        resolve_user_station_context,
        is_record_in_station,
        register_media_station_file
    )

    async with AsyncSessionLocal() as session:
        user_st = await resolve_user_station_context(user, session)
        if not user_st.get("station_id") and not user_st.get("is_statewide"):
            raise HTTPException(
                status_code=403,
                detail="Permission Denied: Unassigned officers cannot upload case evidence."
            )

        if case_ref_no:
            complaint = await find_complaint_by_ref(session, case_ref_no)
            if complaint:
                if not is_record_in_station(complaint.police_station_id, None, complaint.complaint_reference_number, user_st):
                    raise HTTPException(
                        status_code=403,
                        detail="Permission Denied: Cannot upload evidence to another station's case."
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
            station_id=user_st.get("station_id"),
            case_ref_no=case_ref_no
        )

        sha256_hash = hashlib.sha256(ef_bytes).hexdigest()
        file_info = {
            "name": fname,
            "filename": fname,
            "path": f"/api/cases/evidence/{safe_name}",
            "file_url": f"/api/cases/evidence/{safe_name}",
            "uri": saved_uri,
            "url": f"/api/cases/evidence/{safe_name}",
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


@router.post("/api/cases")
async def api_create_case(request: Request):
    user = get_current_user_from_req(request, allow_query_token=False)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required to register complaints.")
    content_type = request.headers.get("content-type", "")
    
    if "multipart/form-data" in content_type:
        try:
            form_data = await request.form()
            case_payload_str = form_data.get("caseData")
            case_payload = json.loads(case_payload_str) if case_payload_str else {}
            audio_file = form_data.get("audioFile")
            if case_payload.get("cleanedAudioPath") and str(case_payload["cleanedAudioPath"]).startswith("blob:"):
                case_payload["cleanedAudioPath"] = None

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
                                safe_name = os.path.basename(saved_uri)
                                sha256_hash = hashlib.sha256(ef_bytes).hexdigest()
                                evidence_url = f"/api/cases/evidence/{safe_name}"
                                supporting_docs.append({
                                    "name": fname,
                                    "filename": fname,
                                    "path": evidence_url,
                                    "file_url": evidence_url,
                                    "url": evidence_url,
                                    "uri": saved_uri,
                                    "category": subfolder,
                                    "type": subfolder,
                                    "size": len(ef_bytes),
                                    "sha256_hash": sha256_hash,
                                    "sha256": sha256_hash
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
                user_role = (user.get("role") or "officer").lower()
                user_st = (user.get("stationCode") or user.get("station_code") or "").strip()

                # Derive station code from trusted authenticated identity (unless developer/admin)
                if user_role not in ("developer", "admin"):
                    if not user_st:
                        raise HTTPException(
                            status_code=403,
                            detail="Permission Denied: Officer must belong to a registered police station to register cases."
                        )
                    payload_st = (case_payload.get("stationCode") or "").strip()
                    if payload_st and payload_st != user_st:
                        raise HTTPException(
                            status_code=403,
                            detail="Permission Denied: Cross-station registration is forbidden."
                        )
                    station_code = user_st
                else:
                    station_code = user_st or case_payload.get("stationCode")

                station = None
                if station_code:
                    st_res = await session.execute(
                        select(PoliceStation).where(PoliceStation.station_code == station_code)
                    )
                    station = st_res.scalar_one_or_none()
                
                if not station and user_role != "developer":
                    raise HTTPException(
                        status_code=403,
                        detail="Permission Denied: Officer must belong to a registered police station to register cases."
                    )

                st_code = station.station_code if (station and station.station_code) else "BGM-UDY-001"
                # Generate Official KSP Complaint Reference Number via atomic Option B Sequence Generator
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

                if target_complaint:
                    status_norm = (target_complaint.complaint_status or "").strip().lower()
                    if status_norm in ["registered", "under_investigation", "closed", "charge_sheeted"]:
                        raise HTTPException(
                            status_code=400,
                            detail="Statutory Prohibition: Formally registered FIR/case cannot be re-registered or overwritten under BNSS / Police Act."
                        )

                if target_complaint and user.get("role") != "developer":
                    if not target_complaint.police_station_id or not station or target_complaint.police_station_id != station.station_id:
                        raise HTTPException(status_code=403, detail="Permission Denied: Cross-station registration is forbidden.")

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
                target_complaint.father_husband_name = case_payload.get("fatherHusbandName")
                target_complaint.complainant_age = str(case_payload.get("complainantAge", ""))
                target_complaint.complainant_sex = case_payload.get("complainantSex")
                target_complaint.complainant_occupation = case_payload.get("complainantOccupation")
                target_complaint.complainant_religion = case_payload.get("complainantReligion")
                target_complaint.complainant_caste = case_payload.get("complainantCaste")
                target_complaint.complainant_email = case_payload.get("complainantEmail")
                raw_mob = case_payload.get("complainantPhone") or case_payload.get("mobileNumber") or ""
                target_complaint.complainant_phone = re.sub(r'\D', '', str(raw_mob))[:10] if raw_mob else None
                target_complaint.complainant_nationality = case_payload.get("complainantNationality") or "India"
                target_complaint.complainant_passport_no = case_payload.get("complainantPassportNo")
                target_complaint.complainant_passport_doi = case_payload.get("complainantPassportDoi")
                target_complaint.complainant_address = case_payload.get("complainantAddress")
                target_complaint.complainant_seen_heard = case_payload.get("complainantSeenHeard")
                # Section 2
                target_complaint.act_and_section = case_payload.get("actAndSection")
                # Section 3
                target_complaint.occurrence_day = case_payload.get("occurrenceDay")
                target_complaint.occurrence_from_date = case_payload.get("occurrenceFromDate")
                target_complaint.occurrence_from_time = case_payload.get("occurrenceFromTime")
                target_complaint.occurrence_to_date = case_payload.get("occurrenceToDate")
                target_complaint.occurrence_to_time = case_payload.get("occurrenceToTime")
                target_complaint.info_type = case_payload.get("infoType") or "Written"
                target_complaint.delay_reason = case_payload.get("delayReason")
                target_complaint.gd_entry_no_time = case_payload.get("gdEntryNoTime")
                target_complaint.info_received_datetime = now_ist_naive().strftime("%d/%m/%Y %H:%M:%S")
                # Section 4
                target_complaint.place_of_occurrence = case_payload.get("placeOfOccurrence")
                target_complaint.distance_direction_from_ps = case_payload.get("distanceFromPs")
                target_complaint.village_area = case_payload.get("villageArea")
                target_complaint.beat_name = case_payload.get("beatName")
                target_complaint.other_ps_jurisdiction = case_payload.get("otherPsJurisdiction")
                target_complaint.other_district = case_payload.get("otherDistrict")
                # Section 6-7
                if isinstance(case_payload.get("accusedDetails"), list):
                    target_complaint.accused_details = case_payload["accusedDetails"]
                if isinstance(case_payload.get("victimDetails"), list):
                    target_complaint.victim_details = case_payload["victimDetails"]
                # Section 8-9
                target_complaint.property_stolen_details = case_payload.get("propertyStolenDetails")
                target_complaint.property_total_value = case_payload.get("propertyTotalValue")
                target_complaint.inquest_ud_case_no = case_payload.get("inquestUdCaseNo")
                # Section 10
                target_complaint.fir_contents = case_payload.get("firContents")
                # Section 1: Auto-fill at registration
                target_complaint.fir_date = now_ist_naive().strftime("%d/%m/%Y")
                target_complaint.district = station.district if station else ""
                # Section 14: Auto-fill SHO from station
                if station:
                    target_complaint.sho_name = getattr(station, 'sho_name', '') or ''
                    target_complaint.sho_designation = getattr(station, 'sho_designation', '') or ''
                    target_complaint.copy_to_list = getattr(station, 'copy_to_default', []) or []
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
                        import shutil
                        import tempfile
                        import subprocess as _sp

                        STORAGE_COMPLAINT_DIR = os.path.join(_s.UPLOAD_DIR, "complaint")
                        os.makedirs(STORAGE_COMPLAINT_DIR, exist_ok=True)
                        TEMP_DIR = os.path.join(tempfile.gettempdir(), "kavach_audio")

                        temp_mp3 = os.path.join(TEMP_DIR, mp3_filename)
                        temp_wav = os.path.join(TEMP_DIR, gcs_filename)
                        perm_mp3 = os.path.join(STORAGE_COMPLAINT_DIR, mp3_filename)

                        if os.path.exists(temp_mp3):
                            shutil.copy2(temp_mp3, perm_mp3)
                            try:
                                os.remove(temp_mp3)
                            except Exception:
                                pass
                            target_complaint.cleaned_audio_path = f"/api/v1/complaint/audio/{mp3_filename}"
                        elif os.path.exists(temp_wav) and not os.path.exists(perm_mp3):
                            ffmpeg_cmd = ["ffmpeg", "-y", "-i", temp_wav, "-vn", "-ar", "44100", "-ac", "2", "-b:a", "128k", perm_mp3]
                            _sp.run(ffmpeg_cmd, capture_output=True, text=True, timeout=120)
                            target_complaint.cleaned_audio_path = f"/api/v1/complaint/audio/{mp3_filename}"
                        elif os.path.exists(perm_mp3):
                            target_complaint.cleaned_audio_path = f"/api/v1/complaint/audio/{mp3_filename}"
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

                normalized_docs = normalize_case_supporting_documents(validated_files)
                target_complaint.supporting_documents = normalized_docs

                # Register files with station registry (REM-10)
                for vf in normalized_docs:
                    if isinstance(vf, dict):
                        raw_u = vf.get("url") or vf.get("uri") or vf.get("path") or ""
                        safe_fname = os.path.basename(str(raw_u).split("?")[0])
                        if safe_fname:
                            await register_media_station_file(
                                session=session,
                                file_identifier=safe_fname,
                                station_id=station.station_id if station else None,
                                station_code=station_code,
                                case_ref_no=ref_no
                            )
                target_complaint.complaint_status = "Registered"
                target_complaint.draft_step = 5
                target_complaint.info_received_datetime = now_display()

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
            raise HTTPException(status_code=500, detail="Database operation failed. Please try again later.")

    raise HTTPException(status_code=500, detail="Database session not active.")


@router.get("/api/cases/{case_ref_no:path}/audio")
async def api_get_case_audio(request: Request, case_ref_no: str):
    """Streams cleaned compressed audio for a registered case."""
    actor = get_current_user_from_req(request)
    # REM-19: Query parameter tokens (?token=...) are strictly rejected
    if not actor:
        raise HTTPException(status_code=401, detail="Authentication required to stream case audio")

    decoded_ref_no = urllib.parse.unquote(case_ref_no)
    if HAS_DB:
        try:
            async with AsyncSessionLocal() as session:
                complaint = await find_complaint_by_ref(session, case_ref_no)
                if not complaint:
                    raise HTTPException(status_code=404, detail="Case record not found.")

                # Station tenancy authorization (BUG-12 fail-closed)
                st_ctx = await resolve_user_station_context(actor, session)
                if not is_record_in_station(complaint.police_station_id, None, complaint.complaint_reference_number, st_ctx):
                    raise HTTPException(status_code=403, detail="Permission Denied: Cross-station audio access forbidden.")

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
                    # â”€â”€ 1. If audio_path is a direct gs:// URI â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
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

                    # â”€â”€ 2. Cloud: GCS search across all potential paths & extensions â”€â”€â”€â”€â”€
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
                            try:
                                from google.api_core.exceptions import NotFound as GCSNotFound
                            except ImportError:
                                GCSNotFound = Exception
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

                            # â”€â”€ Fallback GCS blob search by filename substring or case reference sequence â”€â”€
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

                    # â”€â”€ 3. Local disk fallback (dev mode) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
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

                # No audio file found for this case
                pass

        except Exception as e:
            logger.error("Audio streaming DB error", exc_info=True)

    raise HTTPException(status_code=404, detail="Audio statement file not found for this case.")




@router.get("/api/cases/{case_ref_no:path}/letter-pdf")
async def api_get_case_letter_pdf(request: Request, case_ref_no: str):
    """Generates and streams Complaint Letter PDF for given case reference number."""
    user = get_current_user_from_req(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required.")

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

                # Station tenancy authorization check (BUG-01 & BUG-12 fail-closed)
                st_ctx = await resolve_user_station_context(user, session)
                if not is_record_in_station(complaint.police_station_id, None, complaint.complaint_reference_number, st_ctx):
                    raise HTTPException(status_code=403, detail="Permission Denied: Cross-station access forbidden.")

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
                    "complainantPhone": complaint.complainant_phone or "",
                    "stationName": station_name,
                    "stationCode": station_code,
                    "place": place or station_name,
                    "caseRefNo": complaint.complaint_reference_number,
                    "receivedOn": format_ist(complaint.created_at) if complaint.created_at else format_ist(now_ist_naive()),
                    "date": format_display_date(complaint.created_at) if complaint.created_at else format_display_date(now_ist_naive())
                }

                from app.api.v1.complaint import ensure_pdf_service_running
                await ensure_pdf_service_running()
                pdf_service_url = f"http://localhost:{settings.PDF_SERVICE_PORT}/generate-pdf"
                async with httpx.AsyncClient() as client:
                    response = await client.post(pdf_service_url, json={
                        "type": "letter",
                        "data": payload
                    }, headers={"X-Internal-Key": settings.PDF_INTERNAL_KEY}, timeout=30.0)
                    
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
        raise HTTPException(status_code=401, detail="Authentication required.")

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

                # Station tenancy authorization check (BUG-01 & BUG-12 fail-closed)
                st_ctx = await resolve_user_station_context(user, session)
                if not is_record_in_station(c.police_station_id, None, c.complaint_reference_number, st_ctx):
                    raise HTTPException(status_code=403, detail="Permission Denied: Cross-station access forbidden.")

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


                payload = {
                    "complaintReferenceNumber": c.complaint_reference_number,
                    "caseRefNo": c.complaint_reference_number,
                    "complainantName": c.complainant_name or "",
                    "fatherHusbandName": c.father_husband_name or "",
                    "complainantAge": c.complainant_age or "",
                    "complainantSex": c.complainant_sex or "",
                    "complainantOccupation": c.complainant_occupation or "",
                    "complainantReligion": c.complainant_religion or "",
                    "complainantCaste": c.complainant_caste or "",
                    "complainantEmail": c.complainant_email or "",
                    "complainantPhone": c.complainant_phone or "",
                    "complainantNationality": c.complainant_nationality or "India",
                    "complainantPassportNo": c.complainant_passport_no or "",
                    "complainantPassportDoi": c.complainant_passport_doi or "",
                    "complainantAddress": c.complainant_address or "",
                    "complainantSeenHeard": c.complainant_seen_heard or "",
                    "actAndSection": c.act_and_section or "",
                    "occurrenceDay": c.occurrence_day or "",
                    "occurrenceFromDate": c.occurrence_from_date or "",
                    "occurrenceFromTime": c.occurrence_from_time or "",
                    "occurrenceToDate": c.occurrence_to_date or "",
                    "occurrenceToTime": c.occurrence_to_time or "",
                    "infoReceivedDatetime": c.info_received_datetime or "",
                    "infoType": c.info_type or "Written",
                    "delayReason": c.delay_reason or "",
                    "gdEntryNoTime": c.gd_entry_no_time or "",
                    "placeOfOccurrence": c.place_of_occurrence or "",
                    "distanceFromPs": c.distance_direction_from_ps or "",
                    "villageArea": c.village_area or "",
                    "beatName": c.beat_name or "",
                    "otherPsJurisdiction": c.other_ps_jurisdiction or "",
                    "otherDistrict": c.other_district or "",
                    "accusedDetails": c.accused_details or [],
                    "victimDetails": c.victim_details or [],
                    "propertyStolenDetails": c.property_stolen_details or "",
                    "propertyTotalValue": c.property_total_value or "",
                    "inquestUdCaseNo": c.inquest_ud_case_no or "",
                    "firContents": c.fir_contents or "",
                    "firDate": c.fir_date or (format_display_date(c.created_at) if c.created_at else format_display_date(now_ist_naive())),
                    "actionTaken": c.action_taken or "Investigation",
                    "firReadToComplainant": c.fir_read_to_complainant or "Yes",
                    "courtDispatchDatetime": c.court_dispatch_datetime or "",
                    "firCarrierName": c.fir_carrier_name or "",
                    "shoName": c.sho_name or "",
                    "shoDesignation": c.sho_designation or "",
                    "copyToList": c.copy_to_list or [],
                    "dateOfComplaint": format_display(c.created_at) if c.created_at else now_display(),
                    "registeredOn": format_display(c.created_at) if c.created_at else now_display(),
                    "registeredAt": format_display(c.created_at) if c.created_at else now_display(),
                    "receivedOn": format_display(c.created_at) if c.created_at else now_display(),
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
                    }, headers={"X-Internal-Key": settings.PDF_INTERNAL_KEY}, timeout=30.0)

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

                st_code = ""
                st_name = ""
                st_district = ""
                if c.police_station_id:
                    st_res2 = await session.execute(select(PoliceStation).where(PoliceStation.station_id == c.police_station_id))
                    st_obj2 = st_res2.scalar_one_or_none()
                    if st_obj2:
                        st_code = st_obj2.station_code
                        st_name = st_obj2.station_name or ""
                        st_district = st_obj2.district or ""

                # Station tenancy authorization check (BUG-06 IDOR & BUG-12 fail-closed)
                st_ctx = await resolve_user_station_context(user, session)
                if not is_record_in_station(c.police_station_id, None, c.complaint_reference_number, st_ctx):
                    raise HTTPException(status_code=403, detail="Permission Denied: Cross-station case lookup is forbidden.")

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

                # Deduplicate and normalize evidence streaming URLs
                deduped_files = normalize_case_supporting_documents(c.supporting_documents)

                saved_case = {
                    "caseRefNo": c.complaint_reference_number,
                    "complaintReferenceNumber": c.complaint_reference_number,
                    "complainantName": c.complainant_name or "",
                    "fatherHusbandName": c.father_husband_name or "",
                    "complainantAge": c.complainant_age or "",
                    "complainantSex": c.complainant_sex or "",
                    "complainantAddress": c.complainant_address or "",
                    "complainantPhone": c.complainant_phone or "",
                    "complainantOccupation": c.complainant_occupation or "",
                    "complainantReligion": c.complainant_religion or "",
                    "complainantCaste": c.complainant_caste or "",
                    "actAndSection": c.act_and_section or "",
                    "occurrenceFromDate": c.occurrence_from_date or "",
                    "occurrenceFromTime": c.occurrence_from_time or "",
                    "placeOfOccurrence": c.place_of_occurrence or "",
                    "accusedDetails": c.accused_details or [],
                    "victimDetails": c.victim_details or [],
                    "firContents": c.fir_contents or "",
                    "dateOfComplaint": format_display(c.created_at) if c.created_at else now_display(),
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
async def api_update_case(request: Request, case_ref_no: str, payload: dict = Body(...)):
    """Updates complaint details (e.g. from frontend ComplaintContext.updateCase)."""
    user = get_current_user_from_req(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required.")

    decoded_ref_no = urllib.parse.unquote(case_ref_no).strip()
    if HAS_DB:
        try:
            async with AsyncSessionLocal() as session:
                complaint = await find_complaint_by_ref(session, decoded_ref_no)
                if not complaint:
                    raise HTTPException(status_code=404, detail="Complaint record not found.")

                # Station tenancy check (BUG-06 IDOR & BUG-12 fail-closed)
                st_ctx = await resolve_user_station_context(user, session)
                if not is_record_in_station(complaint.police_station_id, None, complaint.complaint_reference_number, st_ctx):
                    raise HTTPException(status_code=403, detail="Permission Denied: Cross-station modification is forbidden.")

                # Statutory Immutability Check (REM-02)
                current_status = (complaint.complaint_status or "").strip().lower()
                if current_status in ["registered", "under_investigation", "closed", "charge_sheeted"]:
                    raise HTTPException(
                        status_code=400,
                        detail="Statutory Prohibition: Formally registered FIR records are legally immutable under BNSS / Police Act and cannot be modified."
                    )

                # Ensure status cannot be directly changed to registered via PUT draft endpoint
                new_status = (payload.get("status") or payload.get("complaint_status") or "").strip().lower()
                if new_status in ["registered", "under_investigation", "closed", "charge_sheeted"]:
                    raise HTTPException(
                        status_code=400,
                        detail="Statutory Prohibition: Registration must be executed through the formal registration workflow."
                    )

                # Update allowable fields
                if "complainantName" in payload:
                    complaint.complainant_name = payload["complainantName"]
                if "complainantPhone" in payload or "complainantMobile" in payload:
                    complaint.complainant_phone = payload.get("complainantPhone") or payload.get("complainantMobile")
                if "actAndSection" in payload:
                    complaint.act_and_section = payload["actAndSection"]
                if "placeOfOccurrence" in payload:
                    complaint.place_of_occurrence = payload["placeOfOccurrence"]
                if "firContents" in payload:
                    complaint.fir_contents = payload["firContents"]
                if "status" in payload or "complaint_status" in payload:
                    complaint.complaint_status = payload.get("status") or payload.get("complaint_status")
                if "draftStep" in payload or "draft_step" in payload:
                    complaint.draft_step = payload.get("draftStep") or payload.get("draft_step")
                if "rawTranscriptText" in payload:
                    complaint.raw_transcript_text = payload["rawTranscriptText"]
                if "formalComplaintLetter" in payload or "complaintLetter" in payload:
                    complaint.formal_complaint_letter = payload.get("formalComplaintLetter") or payload.get("complaintLetter")
                if "accusedDetails" in payload:
                    complaint.accused_details = payload["accusedDetails"]
                if "victimDetails" in payload:
                    complaint.victim_details = payload["victimDetails"]
                if "files" in payload:
                    complaint.supporting_documents = payload["files"]

                await session.commit()
                await session.refresh(complaint)

                saved_case = {
                    "caseRefNo": complaint.complaint_reference_number,
                    "complaintReferenceNumber": complaint.complaint_reference_number,
                    "status": complaint.complaint_status,
                    "complaint_status": complaint.complaint_status,
                    "draftStep": complaint.draft_step or 1,
                    "complainantName": complaint.complainant_name or "",
                    "complainantPhone": complaint.complainant_phone or "",
                    "complainantMobile": complaint.complainant_phone or "",
                    "actAndSection": complaint.act_and_section or "",
                    "placeOfOccurrence": complaint.place_of_occurrence or "",
                    "firContents": complaint.fir_contents or "",
                    "rawTranscriptText": complaint.raw_transcript_text or "",
                    "formalComplaintLetter": complaint.formal_complaint_letter or "",
                    "complaintLetter": complaint.formal_complaint_letter or "",
                    "files": complaint.supporting_documents or [],
                    "accusedDetails": complaint.accused_details or [],
                    "victimDetails": complaint.victim_details or []
                }
                return {"status": "success", "case": saved_case, **saved_case}
        except HTTPException:
            raise
        except Exception as e:
            logger.error("Update case DB error", exc_info=True)
            raise HTTPException(status_code=500, detail="Failed to update case record.")

    raise HTTPException(status_code=500, detail="Database session not active.")


@router.delete("/api/cases/{case_ref_no:path}")
async def api_delete_case(request: Request, case_ref_no: str):
    """Cancels draft complaint record with immutable audit logging. Registered cases/evidence are statutory protected."""
    actor = get_current_user_from_req(request)
    if not actor or not _is_senior(actor):
        raise HTTPException(
            status_code=403,
            detail="Permission Denied: Only Senior Officers (Sub-Inspector, Inspector, SHO) can cancel complaint records."
        )
    decoded_ref_no = urllib.parse.unquote(case_ref_no)
    if HAS_DB:
        try:
            async with AsyncSessionLocal() as session:
                res = await session.execute(select(Complaint).where(Complaint.complaint_reference_number == decoded_ref_no))
                complaint = res.scalar_one_or_none()
                
                if not complaint:
                    logger.info("Case cancel requested for non-existent record", extra={"case_ref": decoded_ref_no})
                    return {"status": "success", "message": f"Case {decoded_ref_no} not found or already cancelled."}

                # Station tenancy check (BUG-06 IDOR & BUG-12 fail-closed)
                st_ctx = await resolve_user_station_context(actor, session)
                if not is_record_in_station(complaint.police_station_id, None, complaint.complaint_reference_number, st_ctx):
                    raise HTTPException(status_code=403, detail="Permission Denied: Cross-station deletion is forbidden.")

                # Statutory protection: Formally registered cases and evidence cannot be deleted by standard officers under BNSS / Police Act
                status_norm = (complaint.complaint_status or "").strip().lower()
                is_admin = (actor.get("role") or "").lower() in ["developer", "system_admin", "admin"]
                if status_norm in ["registered", "under_investigation", "closed", "charge_sheeted"] and not is_admin:
                    raise HTTPException(
                        status_code=400,
                        detail="Statutory Prohibition: Formally registered cases and evidence cannot be deleted under BNSS / Police Act. Only Station System Administrators or Developers can purge records."
                    )

                # Purge physical audio file (GCS Cloud + Local Disk)
                if complaint.cleaned_audio_path:
                    try:
                        StorageManager.delete_file(complaint.cleaned_audio_path)
                    except Exception as e_del:
                        logger.warning(f"Failed to delete audio file {complaint.cleaned_audio_path}: {e_del}")

                # Purge physical supporting document files (images, videos, PDFs, audio)
                if complaint.supporting_documents and isinstance(complaint.supporting_documents, list):
                    for doc in complaint.supporting_documents:
                        doc_uri = (doc.get("uri") or doc.get("path") or doc.get("url") or doc.get("fileUrl")) if isinstance(doc, dict) else str(doc)
                        if doc_uri:
                            try:
                                StorageManager.delete_file(doc_uri)
                            except Exception as e_del:
                                logger.warning(f"Failed to delete evidence file {doc_uri}: {e_del}")

                # Immutable audit log entry
                actor_uid = None
                if actor.get("user_id"):
                    try:
                        candidate_uid = uuid.UUID(str(actor["user_id"]))
                        u_exists = (await session.execute(select(User.user_id).where(User.user_id == candidate_uid))).scalar_one_or_none()
                        if u_exists:
                            actor_uid = candidate_uid
                    except Exception:
                        pass
                if not actor_uid and actor.get("kgidNumber"):
                    u_by_kgid = (await session.execute(select(User.user_id).where(User.kgid_number == actor["kgidNumber"]))).scalar_one_or_none()
                    if u_by_kgid:
                        actor_uid = u_by_kgid

                audit_entry = AuditLog(
                    station_id=complaint.police_station_id,
                    user_id=actor_uid,
                    action="CASE_RECORD_DELETED",
                    resource_type="complaint",
                    resource_id=complaint.complaint_reference_number,
                    details={
                        "actor_kgid": actor.get("kgidNumber"),
                        "actor_role": actor.get("role"),
                        "previous_status": status_norm,
                        "reference_no": complaint.complaint_reference_number
                    },
                    ip_address=request.client.host if request.client else None
                )
                session.add(audit_entry)

                # Permanently delete database complaint row
                await session.delete(complaint)
                await session.commit()

                logger.info("Case record and physical files purged and audit logged", extra={"case_ref": decoded_ref_no})
                return {"status": "success", "message": f"Complaint {decoded_ref_no} and associated physical files successfully deleted."}
        except HTTPException:
            raise
        except Exception as e:
            logger.error("Cancel case DB error", exc_info=True)
            raise HTTPException(status_code=500, detail="Failed to cancel case record.")

    raise HTTPException(status_code=500, detail="Database session not active.")




# --- USERS MANAGEMENT ENDPOINTS ---

@router.get("/api/users")
async def api_get_users(request: Request):
    user = get_current_user_from_req(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required.")
    if HAS_DB:
        try:
            async with AsyncSessionLocal() as session:
                stmt = select(User).where(User.role == "officer")
                st_ctx = await resolve_user_station_context(user, session)
                if not st_ctx.get("is_unscoped"):
                    if not st_ctx.get("station_ids"):
                        return {"status": "success", "users": []}
                    stmt = stmt.where(User.station_id.in_(list(st_ctx["station_ids"])))
                        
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

                # 3. Pre-validation: Check for Duplicate Mobile Number
                si_mobile = payload.get("siMobileNumber")
                if si_mobile:
                    mobile_res = await session.execute(select(User).where(User.mobile_number == si_mobile))
                    existing_mobile = mobile_res.scalars().first()
                    if existing_mobile:
                        raise HTTPException(
                            status_code=400,
                            detail=f"Official Mobile Number '{si_mobile}' is already linked to officer '{existing_mobile.full_name}' (KGID: {existing_mobile.kgid_number})."
                        )

                # 4. Create Station and Provision SI Account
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
                    mobile_number=si_mobile,
                    password_hash=hash_password(si_password),
                    role="system_admin",
                    status="active",
                    is_mobile_verified=True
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
            if "users_kgid_number_key" in err_str or "kgid_number" in err_str:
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


def _empty_module_count() -> dict:
    """Return an initialized per-module count bucket."""
    return {"total": 0, "finalized": 0, "draft": 0}


def _build_unlinked_station_matchers(stations, all_users):
    """Build deterministic lookups to attribute station_id-NULL legacy/draft records."""
    user_station_map = {str(u.user_id): str(u.station_id) for u in all_users if u.station_id}

    name_freq = {}
    for st in stations:
        if st.station_name:
            norm = st.station_name.strip().lower()
            name_freq[norm] = name_freq.get(norm, 0) + 1
    station_name_map = {
        st.station_name.strip().lower(): str(st.station_id)
        for st in stations
        if st.station_name and name_freq.get(st.station_name.strip().lower()) == 1
    }

    code_patterns = [
        (
            re.compile(rf"(?<![A-Z0-9_-]){re.escape(st.station_code.strip().upper())}(?![A-Z0-9_-])"),
            str(st.station_id),
        )
        for st in sorted(
            (s for s in stations if s.station_code and len(s.station_code.strip()) >= 3),
            key=lambda s: len(s.station_code.strip()),
            reverse=True,
        )
    ]
    return user_station_map, code_patterns, station_name_map


def _resolve_unlinked_station_id(io_id, ref_values, police_station_name, matchers) -> Optional[str]:
    """Resolve owning station_id for records where station_id is NULL."""
    user_station_map, code_patterns, station_name_map = matchers

    for raw_ref in ref_values:
        if raw_ref:
            ref_upper = str(raw_ref).strip().upper()
            for pat, sid in code_patterns:
                if pat.search(ref_upper):
                    return sid

    if police_station_name:
        norm_name = str(police_station_name).strip().lower()
        if norm_name in station_name_map:
            return station_name_map[norm_name]

    if io_id and str(io_id) in user_station_map:
        return user_station_map[str(io_id)]

    return None


async def _collect_workstation_counts_by_station(session, model, ref_col, matchers) -> dict:
    """Batch-count total, finalized, and draft records per station across workstation tables."""
    is_finalized = func.lower(func.coalesce(model.status, "")) == "finalized"
    grouped_res = await session.execute(
        select(
            model.station_id,
            func.count(model.id),
            func.count(case((is_finalized, 1))),
        )
        .where(model.station_id.is_not(None))
        .group_by(model.station_id)
    )

    counts = {}
    for st_id, total_cnt, fin_cnt in grouped_res.all():
        tot = int(total_cnt or 0)
        fin = int(fin_cnt or 0)
        counts[str(st_id)] = {
            "total": tot,
            "finalized": fin,
            "draft": max(0, tot - fin),
        }

    unlinked_res = await session.execute(
        select(
            model.io_id,
            model.case_ref_no,
            ref_col,
            model.police_station_name,
            model.status,
        ).where(model.station_id.is_(None))
    )
    for io_id, case_ref_no, rec_ref_no, ps_name, status_val in unlinked_res.all():
        resolved_sid = _resolve_unlinked_station_id(
            io_id=io_id,
            ref_values=(case_ref_no, rec_ref_no),
            police_station_name=ps_name,
            matchers=matchers,
        )
        if not resolved_sid:
            continue
        bucket = counts.setdefault(resolved_sid, _empty_module_count())
        bucket["total"] += 1
        if (status_val or "").strip().lower() == "finalized":
            bucket["finalized"] += 1
        else:
            bucket["draft"] += 1

    return counts


@router.get("/api/developer/stations")
async def api_get_developer_stations(request: Request):
    """Developer endpoint: Returns all provisioned Police Stations, SI admins, and 4-module case counts."""
    user = get_current_user_from_req(request)
    if not user or (user.get("role") or "").lower() != "developer":
        raise HTTPException(status_code=403, detail="Developer access required.")

    if HAS_DB:
        try:
            async with AsyncSessionLocal() as session:
                from app.models.panchanama_models import Panchanama
                from app.models.inquest_models import Inquest
                from app.models.witness_models import WitnessStatement

                st_res = await session.execute(select(PoliceStation).order_by(PoliceStation.created_at.desc()))
                stations = st_res.scalars().all()

                # Bulk fetch all users and group by station_id to prevent N+1 query degradation
                users_res = await session.execute(select(User))
                all_users = users_res.scalars().all()
                users_by_station = {}
                for u in all_users:
                    if u.station_id:
                        users_by_station.setdefault(str(u.station_id), []).append(u)

                # Bulk fetch Complaint counts (Total, Registered, Draft) grouped by station
                is_registered = and_(
                    func.lower(func.coalesce(Complaint.complaint_status, "")) == "registered",
                    ~func.coalesce(Complaint.complaint_reference_number, "").ilike("DRAFT-%"),
                )
                counts_res = await session.execute(
                    select(
                        Complaint.police_station_id,
                        func.count(Complaint.complaint_id),
                        func.count(case((is_registered, 1))),
                    )
                    .where(Complaint.police_station_id.is_not(None))
                    .group_by(Complaint.police_station_id)
                )
                complaints_by_station = {}
                for st_id, tot_cnt, reg_cnt in counts_res.all():
                    tot = int(tot_cnt or 0)
                    reg = int(reg_cnt or 0)
                    complaints_by_station[str(st_id)] = {
                        "total": tot,
                        "finalized": reg,
                        "draft": max(0, tot - reg),
                    }

                # Bulk fetch Panchanama, Witness Statement, and Inquest counts grouped by station
                matchers = _build_unlinked_station_matchers(stations, all_users)
                panchanamas_by_station = await _collect_workstation_counts_by_station(
                    session, Panchanama, Panchanama.panchanama_ref_no, matchers
                )
                witness_by_station = await _collect_workstation_counts_by_station(
                    session, WitnessStatement, WitnessStatement.witness_ref_no, matchers
                )
                inquests_by_station = await _collect_workstation_counts_by_station(
                    session, Inquest, Inquest.inquest_ref_no, matchers
                )

                station_list = []
                for st in stations:
                    sid = str(st.station_id)
                    st_users = users_by_station.get(sid, [])
                    si_users = [u for u in st_users if u.role == "system_admin"]
                    sub_users = [u for u in st_users if u.role == "officer"]

                    mapped_sis = [{
                        "id": str(u.user_id),
                        "fullName": u.full_name,
                        "kgidNumber": u.kgid_number,
                        "designation": u.designation,
                        "mobileNumber": u.mobile_number or ""
                    } for u in si_users]

                    mapped_subs = [{
                        "id": str(u.user_id),
                        "fullName": u.full_name,
                        "kgidNumber": u.kgid_number,
                        "designation": u.designation,
                        "mobileNumber": u.mobile_number or "",
                        "status": u.status
                    } for u in sub_users]

                    comp_stats = complaints_by_station.get(sid) or _empty_module_count()
                    panch_stats = panchanamas_by_station.get(sid) or _empty_module_count()
                    wit_stats = witness_by_station.get(sid) or _empty_module_count()
                    inq_stats = inquests_by_station.get(sid) or _empty_module_count()

                    total_all_modules = (
                        comp_stats["total"]
                        + panch_stats["total"]
                        + wit_stats["total"]
                        + inq_stats["total"]
                    )
                    total_finalized = (
                        comp_stats["finalized"]
                        + panch_stats["finalized"]
                        + wit_stats["finalized"]
                        + inq_stats["finalized"]
                    )
                    total_draft = (
                        comp_stats["draft"]
                        + panch_stats["draft"]
                        + wit_stats["draft"]
                        + inq_stats["draft"]
                    )

                    station_list.append({
                        "stationId": sid,
                        "stationCode": st.station_code,
                        "stationName": st.station_name,
                        "district": st.district,
                        "address": st.address or "",
                        "contactNumber": st.contact_number or "",
                        "adminInfo": mapped_sis[0] if mapped_sis else None,
                        "allAdmins": mapped_sis,
                        "subordinates": mapped_subs,
                        "casesCount": comp_stats["total"],
                        "moduleCounts": {
                            "complaints": comp_stats,
                            "panchanamas": panch_stats,
                            "witnessStatements": wit_stats,
                            "inquests": inq_stats,
                            "totalAllModules": total_all_modules,
                            "totalFinalized": total_finalized,
                            "totalDraft": total_draft,
                        },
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
                    mobile_number=payload.get("mobileNumber"),
                    password_hash=hash_password(raw_password),
                    role="officer",
                    status="active",
                    is_mobile_verified=True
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


async def verify_station_admin_scope(session, actor: dict, target_user: User):
    """
    Enforces REM-05 and REM-06:
    1. Developers have global access across all stations.
    2. System Admins can ONLY administer accounts in their own station.
    3. System Admins CANNOT modify or administer developer accounts.
    4. Fail-closed: if actor or target user lacks a verified station, access is rejected.
    """
    actor_role = actor.get("role")
    if actor_role == "developer":
        return

    if target_user.role == "developer":
        raise HTTPException(
            status_code=403,
            detail="Permission Denied: Station administrators cannot administer or modify developer accounts."
        )

    actor_st_code = actor.get("stationCode") or actor.get("station_code")
    if not actor_st_code:
        raise HTTPException(status_code=403, detail="Permission Denied: Administrator has no assigned station.")

    if not target_user.station_id:
        raise HTTPException(status_code=403, detail="Permission Denied: Target user has no assigned station.")

    st_res = await session.execute(select(PoliceStation).where(PoliceStation.station_id == target_user.station_id))
    target_station = st_res.scalar_one_or_none()
    if not target_station or target_station.station_code.strip().lower() != actor_st_code.strip().lower():
        raise HTTPException(status_code=403, detail="Permission Denied: Cross-station user administration is strictly forbidden.")


@router.post("/api/auth/register")
async def api_register_officer(request: Request, payload: dict):
    user = get_current_user_from_req(request)
    if not user or user.get("role") not in ("developer", "system_admin"):
        raise HTTPException(status_code=403, detail="Only System Admin or Developer can register officer accounts.")

    caller_role = user.get("role")
    requested_role = (payload.get("role") or "officer").strip().lower()

    # REM-06: Prevent privilege escalation to developer
    if requested_role == "developer" and caller_role != "developer":
        raise HTTPException(
            status_code=403,
            detail="Privilege Escalation Blocked: Station administrators cannot register developer accounts."
        )
    if caller_role == "system_admin" and requested_role not in ("officer", "system_admin"):
        raise HTTPException(
            status_code=403,
            detail=f"Unauthorized Role: Station administrators cannot create accounts with role '{requested_role}'."
        )

    if HAS_DB:
        try:
            async with AsyncSessionLocal() as session:
                if caller_role == "developer":
                    target_st_code = payload.get("stationCode") or user.get("stationCode")
                else:
                    # REM-05: Force station to caller's own station
                    target_st_code = user.get("stationCode")
                    if not target_st_code:
                        raise HTTPException(status_code=403, detail="Permission Denied: Administrator has no assigned station.")

                station = None
                if target_st_code:
                    st_res = await session.execute(select(PoliceStation).where(PoliceStation.station_code == target_st_code))
                    station = st_res.scalar_one_or_none()

                if not station and caller_role != "developer":
                    raise HTTPException(status_code=403, detail="Permission Denied: Police station record not found.")

                from app.core.security import hash_password
                raw_password = payload.get("password")
                if not raw_password:
                    raise HTTPException(status_code=400, detail="Password is required for registration")

                new_user = User(
                    station_id=station.station_id if station else None,
                    kgid_number=payload.get("kgidNumber"),
                    full_name=payload.get("fullName"),
                    designation=payload.get("designation") or "Police Sub-Inspector",
                    mobile_number=payload.get("mobileNumber"),
                    password_hash=hash_password(raw_password),
                    role=requested_role,
                    status="active",
                    is_mobile_verified=True
                )
                session.add(new_user)
                await session.commit()
                return {"status": "success", "message": "Officer account registered successfully."}
        except HTTPException:
            raise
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
                if not target_user:
                    raise HTTPException(status_code=404, detail="User not found.")

                await verify_station_admin_scope(session, actor, target_user)

                target_user.status = payload.get("status", "active")
                await session.commit()
                return {"status": "success", "message": f"User status updated to {target_user.status}."}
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
    # Officers may only reset their own password; admins/developers can reset anyone within scope
    if actor.get("role") not in ("developer", "system_admin") and actor.get("kgidNumber") != kgid_number:
        raise HTTPException(status_code=403, detail="You do not have permission to reset another officer's password.")
    if HAS_DB:
        try:
            async with AsyncSessionLocal() as session:
                res = await session.execute(select(User).where(User.kgid_number == kgid_number))
                target_user = res.scalar_one_or_none()
                if not target_user:
                    raise HTTPException(status_code=404, detail="User not found or missing password.")

                if actor.get("role") != "officer":
                    await verify_station_admin_scope(session, actor, target_user)

                if not payload.get("password"):
                    raise HTTPException(status_code=400, detail="Password is required.")

                from app.core.security import hash_password
                target_user.password_hash = hash_password(payload["password"])
                await session.commit()
                return {"status": "success", "message": "User password reset successfully."}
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
                if not target_user:
                    raise HTTPException(status_code=404, detail="User not found.")

                await verify_station_admin_scope(session, actor, target_user)

                await session.execute(delete(User).where(User.kgid_number == kgid_number))
                await session.commit()
                return {"status": "success", "message": f"User {kgid_number} deleted."}
        except HTTPException:
            raise
        except Exception as e:
            logger.error("Delete user DB error", exc_info=True)
            raise HTTPException(status_code=500, detail="Failed to delete user from database.")

    raise HTTPException(status_code=500, detail="Database session not active.")


@router.put("/api/users/{kgid_number}")
async def api_update_user_details(kgid_number: str, payload: dict, request: Request):
    """Updates officer details (FullName, Designation, MobileNumber, Role, and optional Password). Requires authorization."""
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

                if actor.get("role") != "officer":
                    await verify_station_admin_scope(session, actor, target_user)

                # Check for role escalation attempt
                if "role" in payload:
                    new_role = str(payload["role"]).strip().lower()
                    if new_role == "developer" and actor.get("role") != "developer":
                        raise HTTPException(status_code=403, detail="Privilege Escalation Blocked: Cannot assign developer role.")
                    if actor.get("role") == "system_admin" and new_role not in ("officer", "system_admin"):
                        raise HTTPException(status_code=403, detail=f"Unauthorized role: Cannot assign role '{new_role}'.")
                    if actor.get("role") in ("developer", "system_admin"):
                        target_user.role = new_role

                if "fullName" in payload and payload["fullName"]:
                    target_user.full_name = payload["fullName"]
                if "designation" in payload and payload["designation"]:
                    target_user.designation = payload["designation"]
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





# â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
# ROLE PERMISSIONS - GET/PUT /api/role-permissions
# Developer: view + edit. System Admin: view only.
# â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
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


# â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
# DASHBOARD STATS - GET /api/dashboard/stats
# All roles can view (scoped by station for SI and officer)
# â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
@router.get("/api/dashboard/stats")
async def api_get_dashboard_stats(request: Request):
    user = get_current_user_from_req(request)
    if not user:
        raise HTTPException(status_code=401, detail="Unauthorized")
    role = user.get("role", "")

    if HAS_DB:
        try:
            async with AsyncSessionLocal() as session:
                st_ctx = await resolve_user_station_context(user, session)
                if role != "developer" and not st_ctx.get("station_ids"):
                    return {
                        "status": "success",
                        "stats": {
                            "total_complaints": 0,
                            "pending_complaints": 0,
                            "registered_complaints": 0,
                            "draft_complaints": 0,
                            "today_complaints": 0,
                            "total_officers": 0,
                            "total_station_records": 0,
                            "total_all_filings": 0,
                            "total_pending": 0,
                            "today_total": 0,
                            "panchanama": {"total": 0, "finalized": 0, "draft": 0, "today": 0},
                            "inquest": {"total": 0, "finalized": 0, "draft": 0, "today": 0},
                            "witness": {"total": 0, "finalized": 0, "draft": 0, "today": 0},
                            "categories": {"theft": 0, "accident": 0, "assault": 0, "fraud": 0, "property": 0, "other": 0},
                            "station_info": {},
                            "station_comparisons": [],
                            "station": user.get("station", ""),
                        }
                    }

                from app.models.panchanama_models import Panchanama
                from app.models.inquest_models import Inquest
                from app.models.witness_models import WitnessStatement
                from datetime import datetime, time

                # Compute live stats from DB strictly filtered by station
                base_filter = Complaint.police_station_id.in_(list(st_ctx["station_ids"])) if st_ctx.get("station_ids") else True
                total = (await session.execute(select(func.count(Complaint.complaint_id)).where(base_filter))).scalar() or 0
                pending = (await session.execute(select(func.count(Complaint.complaint_id)).where(base_filter).where(Complaint.complaint_status == "Pending Review"))).scalar() or 0
                registered = (await session.execute(select(func.count(Complaint.complaint_id)).where(base_filter).where(Complaint.complaint_status == "Registered"))).scalar() or 0
                draft = (await session.execute(select(func.count(Complaint.complaint_id)).where(base_filter).where(Complaint.complaint_status == "Draft"))).scalar() or 0

                # Today's midnight in IST
                now_dt = now_ist_naive()
                today_midnight = datetime.combine(now_dt.date(), time.min)
                try:
                    today_complaints = (await session.execute(select(func.count(Complaint.complaint_id)).where(base_filter).where(Complaint.created_at >= today_midnight))).scalar() or 0
                except Exception:
                    today_complaints = 0

                # Panchanama
                p_filter = Panchanama.station_id.in_(list(st_ctx["station_ids"])) if st_ctx.get("station_ids") else True
                try:
                    total_panch = (await session.execute(select(func.count(Panchanama.id)).where(p_filter))).scalar() or 0
                    fin_panch = (await session.execute(select(func.count(Panchanama.id)).where(p_filter).where(func.lower(Panchanama.status) == "finalized"))).scalar() or 0
                    draft_panch = max(0, total_panch - fin_panch)
                    today_panch = (await session.execute(select(func.count(Panchanama.id)).where(p_filter).where(Panchanama.created_at >= today_midnight))).scalar() or 0
                except Exception:
                    total_panch, fin_panch, draft_panch, today_panch = 0, 0, 0, 0

                # Inquest
                i_filter = Inquest.station_id.in_(list(st_ctx["station_ids"])) if st_ctx.get("station_ids") else True
                try:
                    total_inq = (await session.execute(select(func.count(Inquest.id)).where(i_filter))).scalar() or 0
                    fin_inq = (await session.execute(select(func.count(Inquest.id)).where(i_filter).where(func.lower(Inquest.status) == "finalized"))).scalar() or 0
                    draft_inq = max(0, total_inq - fin_inq)
                    today_inq = (await session.execute(select(func.count(Inquest.id)).where(i_filter).where(Inquest.created_at >= today_midnight))).scalar() or 0
                except Exception:
                    total_inq, fin_inq, draft_inq, today_inq = 0, 0, 0, 0

                # Witness Statement
                w_filter = WitnessStatement.station_id.in_(list(st_ctx["station_ids"])) if st_ctx.get("station_ids") else True
                try:
                    total_wit = (await session.execute(select(func.count(WitnessStatement.id)).where(w_filter))).scalar() or 0
                    fin_wit = (await session.execute(select(func.count(WitnessStatement.id)).where(w_filter).where(func.lower(WitnessStatement.status) == "finalized"))).scalar() or 0
                    draft_wit = max(0, total_wit - fin_wit)
                    today_wit = (await session.execute(select(func.count(WitnessStatement.id)).where(w_filter).where(WitnessStatement.created_at >= today_midnight))).scalar() or 0
                except Exception:
                    total_wit, fin_wit, draft_wit, today_wit = 0, 0, 0, 0

                # Officers at station
                officer_filter = User.station_id.in_(list(st_ctx["station_ids"])) if st_ctx.get("station_ids") else True
                officers = (await session.execute(select(func.count(User.user_id)).where(User.role == "officer").where(officer_filter))).scalar() or 0

                # Cumulative calculations
                total_official_records = registered + fin_panch + fin_inq + fin_wit
                total_all_records = total + total_panch + total_inq + total_wit
                total_pending = draft + pending + draft_panch + draft_inq + draft_wit
                today_total = today_complaints + today_panch + today_inq + today_wit

                # Categories distribution for complaints
                cat_counts = {"theft": 0, "accident": 0, "assault": 0, "fraud": 0, "property": 0, "other": 0}
                try:
                    res_complaints = await session.execute(select(Complaint.act_and_section, Complaint.fir_contents, Complaint.formal_complaint_letter).where(base_filter))
                    rows = res_complaints.all() if hasattr(res_complaints, "all") else []
                    for row in rows:
                        txt_comb = f"{row[0] or ''} {row[1] or ''} {row[2] or ''}".lower()
                        if any(k in txt_comb for k in ["theft", "burglary", "robbery", "stolen", "ಕಳ್ಳತನ"]):
                            cat_counts["theft"] += 1
                        elif any(k in txt_comb for k in ["accident", "281", "106", "rash", "collision", "hit and run", "ಅಪಘಾತ", "ವಾಹನ"]):
                            cat_counts["accident"] += 1
                        elif any(k in txt_comb for k in ["assault", "fight", "115", "118", "attack", "ಗಾಯ", "ಹಲ್ಲೆ"]):
                            cat_counts["assault"] += 1
                        elif any(k in txt_comb for k in ["cyber", "fraud", "cheating", "318", "316", "ವಂಚನೆ"]):
                            cat_counts["fraud"] += 1
                        elif any(k in txt_comb for k in ["property", "dispute", "damage", "trespass", "324", "ಆಸ್ತಿ"]):
                            cat_counts["property"] += 1
                        else:
                            cat_counts["other"] += 1
                except Exception:
                    pass

                # Station Profile Metadata
                st_info = {}
                st_ids = list(st_ctx.get("station_ids") or [])
                target_station_id = st_ids[0] if st_ids else None
                if target_station_id:
                    try:
                        st_obj = (await session.execute(select(PoliceStation).where(PoliceStation.station_id == target_station_id))).scalar_one_or_none()
                        if st_obj:
                            st_info = {
                                "station_code": st_obj.station_code,
                                "station_name": st_obj.station_name,
                                "district": st_obj.district,
                                "circle_sub_division": st_obj.circle_sub_division or "",
                                "court_name": st_obj.court_name or "",
                                "sho_name": st_obj.sho_name or "",
                                "sho_designation": st_obj.sho_designation or "Inspector"
                            }
                    except Exception:
                        pass

                # Station Comparisons: strictly empty in station dashboard to maintain absolute station isolation
                station_comparisons = []

                # Upsert stats into dashboard_statistics table (if assigned to a specific station)
                if target_station_id:
                    stats_res = await session.execute(select(DashboardStatistics).where(DashboardStatistics.station_id == target_station_id))
                    stats_row = stats_res.scalar_one_or_none()
                    if not stats_row:
                        stats_row = DashboardStatistics(station_id=target_station_id)
                        session.add(stats_row)
                    stats_row.total_complaints      = total
                    stats_row.pending_complaints     = pending
                    stats_row.registered_complaints  = registered
                    stats_row.draft_complaints       = draft
                    stats_row.total_officers         = officers
                    await session.commit()

                return {
                    "status": "success",
                    "stats": {
                        "total_complaints":       total,
                        "pending_complaints":     pending,
                        "registered_complaints":  registered,
                        "draft_complaints":       draft,
                        "today_complaints":       today_complaints,
                        "total_officers":         officers,
                        "total_station_records":  total_official_records,
                        "total_all_filings":      total_all_records,
                        "total_pending":          total_pending,
                        "today_total":            today_total,
                        "panchanama": {
                            "total": total_panch,
                            "finalized": fin_panch,
                            "draft": draft_panch,
                            "today": today_panch,
                        },
                        "inquest": {
                            "total": total_inq,
                            "finalized": fin_inq,
                            "draft": draft_inq,
                            "today": today_inq,
                        },
                        "witness": {
                            "total": total_wit,
                            "finalized": fin_wit,
                            "draft": draft_wit,
                            "today": today_wit,
                        },
                        "categories": cat_counts,
                        "station_info": st_info,
                        "station_comparisons": station_comparisons,
                        "station": user.get("station", ""),
                    }
                }
        except Exception as e:
            logger.error("Dashboard stats error", exc_info=True)
            raise HTTPException(status_code=500, detail="Failed to fetch dashboard stats.")
    return {"status": "success", "stats": {}}
