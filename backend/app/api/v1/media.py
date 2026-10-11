"""
media.py — KavachAI Unified Authenticated Media & Evidence Streaming
Replaces unauthenticated static file directory mounts (/uploads, /storage/media)
with secured, token-validated streaming endpoints supporting HTTP Range Requests
for HTML5 audio/video seeking, secure image previews, and PDF evidence rendering.
"""
import os
import io
import urllib.parse
import tempfile
import logging
from typing import Optional

from fastapi import APIRouter, Request, HTTPException
from fastapi.responses import FileResponse, StreamingResponse, Response

from app.core.config import settings
from app.core.storage import StorageManager
from app.core.security import decode_access_token

logger = logging.getLogger("kavachai.media")

router = APIRouter(tags=["Authenticated Media Streaming"])


# ── Authentication Helper for Media Streaming ─────────────────────────────────
def get_authenticated_user_for_media(request: Request) -> Optional[dict]:
    """
    Validates authentication token from:
    1. HTTP Authorization header ('Bearer <token>')
    2. URL Query parameter ('?token=<token>') — Required for HTML <audio>, <img>, <video>, <iframe>, and new browser tabs
    3. HTTP Cookies ('kavach_token' or 'token') — Automatic browser fallback for active sessions
    """
    token = None

    # 1. Bearer Header
    auth_header = request.headers.get("Authorization")
    if auth_header and auth_header.startswith("Bearer "):
        token = auth_header.split(" ")[1].strip()

    # 2. Cookies (Automatic browser session fallback)
    if not token:
        token = request.cookies.get("kavach_token") or request.cookies.get("token")

    # 3. Query parameter for HTML <audio>, <img>, <video>, <iframe> streaming
    if not token:
        token = request.query_params.get("token") or request.query_params.get("access_token")

    if not token:
        return None

    try:
        decoded = decode_access_token(token, settings.SECRET_KEY)
        if decoded:
            uid = decoded.get("sub") or decoded.get("id") or decoded.get("user_id")
            decoded["id"] = str(uid) if uid else None
            decoded["user_id"] = decoded["id"]
        return decoded
    except Exception as e:
        logger.warning(f"Media streaming token validation failed: {e}")
        return None


# ── MIME Type Mapping ────────────────────────────────────────────────────────
def get_media_mime_type(file_path: str) -> str:
    ext = os.path.splitext(file_path)[1].lstrip(".").lower()
    mime_map = {
        "mp3": "audio/mpeg",
        "wav": "audio/wav",
        "m4a": "audio/mp4",
        "aac": "audio/aac",
        "ogg": "audio/ogg",
        "flac": "audio/flac",
        "webm": "audio/webm" if "audio" in file_path.lower() else "video/webm",
        "mp4": "video/mp4",
        "mkv": "video/x-matroska",
        "avi": "video/x-msvideo",
        "mov": "video/quicktime",
        "jpg": "image/jpeg",
        "jpeg": "image/jpeg",
        "png": "image/png",
        "webp": "image/webp",
        "gif": "image/gif",
        "bmp": "image/bmp",
        "svg": "image/svg+xml",
        "pdf": "application/pdf",
        "txt": "text/plain",
        "json": "application/json",
        "doc": "application/msword",
        "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    }
    return mime_map.get(ext, "application/octet-stream")


# ── Path Traversal Guard & File Resolver ──────────────────────────────────────
def sanitize_and_resolve_media_path(file_path: str) -> Optional[str]:
    """
    Defends against path traversal attacks (e.g. ../, %2e%2e/, absolute roots)
    and resolves the canonical disk path across all authorized media directories.
    """
    if not file_path:
        return None

    # Double unquote to neutralize nested encoding attacks
    raw_path = urllib.parse.unquote(urllib.parse.unquote(str(file_path))).strip()

    # Reject null bytes and illegal control characters
    if "\x00" in raw_path or "\r" in raw_path or "\n" in raw_path:
        raise HTTPException(status_code=400, detail="Invalid characters in media file path")

    # Normalize path separators
    clean_path = raw_path.replace("\\", "/")
    while clean_path.startswith("/"):
        clean_path = clean_path[1:]

    # Strip Windows drive letters (e.g., C:/)
    if len(clean_path) >= 2 and clean_path[1] == ":":
        clean_path = clean_path[2:].lstrip("/")

    # Check for path traversal sequences
    parts = clean_path.split("/")
    if any(p == ".." for p in parts):
        raise HTTPException(status_code=403, detail="Forbidden: path traversal sequence detected")

    allowed_roots = [
        os.path.abspath(settings.UPLOAD_DIR),
        os.path.abspath(settings.AUDIO_UPLOAD_DIR),
        os.path.abspath(os.path.join(tempfile.gettempdir(), "kavach_audio")),
        os.path.abspath(tempfile.gettempdir())
    ]

    # 1. Try directly joining with UPLOAD_DIR
    candidate = os.path.abspath(os.path.join(settings.UPLOAD_DIR, clean_path))
    if any(candidate == root or candidate.startswith(root + os.sep) for root in allowed_roots):
        if os.path.exists(candidate) and os.path.isfile(candidate):
            return candidate

    # 2. Try StorageManager content-addressable resolution
    try:
        resolved = StorageManager.resolve_file_path(clean_path)
        if resolved and os.path.exists(resolved) and os.path.isfile(resolved):
            res_abs = os.path.abspath(resolved)
            if any(res_abs == root or res_abs.startswith(root + os.sep) for root in allowed_roots):
                return res_abs
    except Exception as e:
        logger.debug(f"StorageManager resolution error for {clean_path}: {e}")

    # 3. Check basename in AUDIO_UPLOAD_DIR
    fname = os.path.basename(clean_path)
    audio_cand = os.path.abspath(os.path.join(settings.AUDIO_UPLOAD_DIR, fname))
    if os.path.exists(audio_cand) and os.path.isfile(audio_cand):
        return audio_cand

    # 4. Check temporary audio cache
    temp_cand = os.path.abspath(os.path.join(tempfile.gettempdir(), "kavach_audio", fname))
    if os.path.exists(temp_cand) and os.path.isfile(temp_cand):
        return temp_cand

    # 5. Search subdirectories under UPLOAD_DIR (e.g. panchanama, complaint, inquest, witness)
    for sub in ["panchanama", "complaint", "inquest", "witness", "documents", "images", "videos", "audio"]:
        sub_cand = os.path.abspath(os.path.join(settings.UPLOAD_DIR, sub, fname))
        if os.path.exists(sub_cand) and os.path.isfile(sub_cand):
            return sub_cand

    return None


# ── Unified Authenticated Media Streaming Handler ────────────────────────────
async def _stream_media_core(request: Request, file_path: str):
    """
    Enforces authentication and strict station-scoping (REM-10) before streaming media files.
    """
    user = get_authenticated_user_for_media(request)
    if not user:
        raise HTTPException(
            status_code=401,
            detail="Authentication required to stream media evidence. Provide Bearer token or ?token= query parameter."
        )

    # Clean file_path of any gs:/, gs://, or bucket prefixes
    raw_clean = str(file_path).replace("\\", "/").strip()
    while raw_clean.startswith("/"):
        raw_clean = raw_clean[1:]

    if raw_clean.startswith("gs:/"):
        raw_clean = raw_clean[4:].lstrip("/")
    elif raw_clean.startswith("gs://"):
        raw_clean = raw_clean[5:].lstrip("/")

    if "storage.googleapis.com" in raw_clean:
        raw_clean = raw_clean.split("storage.googleapis.com/")[-1].lstrip("/")

    if settings.GCS_BUCKET_NAME and raw_clean.startswith(settings.GCS_BUCKET_NAME):
        raw_clean = raw_clean[len(settings.GCS_BUCKET_NAME):].lstrip("/")

    # 1. Resolve physical media availability first (safe failure if missing)
    local_path = sanitize_and_resolve_media_path(raw_clean)
    file_exists = local_path and os.path.exists(local_path)
    gcs_exists = False
    gcs_blob_cand = None

    fname = os.path.basename(raw_clean.split("?")[0])
    base_no_ext, current_ext = os.path.splitext(fname)
    alt_ext = ".mp3" if current_ext.lower() == ".wav" else (".wav" if current_ext.lower() == ".mp3" else current_ext)
    alt_filename = f"{base_no_ext}{alt_ext}"
    sha_prefix = base_no_ext[:2] if len(base_no_ext) >= 2 else ""

    if not file_exists and settings.GCS_BUCKET_NAME:
        try:
            from google.cloud import storage as gcs_storage
            gcs_client = gcs_storage.Client()
            bucket = gcs_client.bucket(settings.GCS_BUCKET_NAME)

            gcs_candidates = [
                raw_clean,
                f"media/{raw_clean}",
                f"audio/permanent/{fname}",
                f"audio/permanent/{alt_filename}",
                f"audio/temp/{fname}",
                f"audio/temp/{alt_filename}",
            ]
            for sub in ["documents", "images", "videos", "audio", "complaint", "panchanama", "inquest", "witness"]:
                if sha_prefix:
                    gcs_candidates.append(f"media/{sub}/sha256/{sha_prefix}/{fname}")
                    if alt_filename != fname:
                        gcs_candidates.append(f"media/{sub}/sha256/{sha_prefix}/{alt_filename}")
                gcs_candidates.append(f"media/{sub}/{fname}")
                if alt_filename != fname:
                    gcs_candidates.append(f"media/{sub}/{alt_filename}")

            for cand in gcs_candidates:
                blob = bucket.blob(cand)
                if blob.exists():
                    gcs_exists = True
                    gcs_blob_cand = blob
                    break
        except Exception as e:
            logger.debug(f"GCS existence probe failed: {e}")

    if not file_exists and not gcs_exists:
        raise HTTPException(status_code=404, detail=f"Media evidence file not found: {file_path}")

    # 2. Strict Station-Tenancy Enforcement (REM-10)
    from app.core.database import AsyncSessionLocal
    from app.core.station_isolation import verify_media_file_station_access
    async with AsyncSessionLocal() as session:
        has_access = await verify_media_file_station_access(user, fname or file_path, session)
        if not has_access:
            raise HTTPException(
                status_code=403,
                detail="Permission Denied: Cross-station media evidence access is strictly forbidden."
            )

    # 3. Stream from Local Disk
    if file_exists:
        media_type = get_media_mime_type(local_path)
        file_name = os.path.basename(local_path)
        logger.info(
            f"Serving authenticated station-scoped media: {file_name} (User: {user.get('kgidNumber') or user.get('name')})"
        )
        return FileResponse(
            local_path,
            media_type=media_type,
            headers={
                "Content-Disposition": f'inline; filename="{file_name}"',
                "Accept-Ranges": "bytes",
                "Cache-Control": "private, max-age=3600"
            }
        )

    # 4. Stream from Google Cloud Storage (Production GCS)
    if gcs_exists and gcs_blob_cand:
        try:
            data = gcs_blob_cand.download_as_bytes()
            media_type = get_media_mime_type(gcs_blob_cand.name)
            return StreamingResponse(
                io.BytesIO(data),
                media_type=media_type,
                headers={
                    "Content-Disposition": f'inline; filename="{os.path.basename(gcs_blob_cand.name)}"',
                    "Content-Length": str(len(data)),
                    "Accept-Ranges": "bytes",
                    "Cache-Control": "private, max-age=3600"
                }
            )
        except Exception as gcs_err:
            logger.warning(f"GCS media streaming error: {gcs_err}")
            raise HTTPException(status_code=500, detail="Failed to stream cloud media.")

    raise HTTPException(status_code=404, detail=f"Media evidence file not found: {file_path}")


# ── Route Registrations ───────────────────────────────────────────────────────
# Replaces unauthenticated static folder mounts with secure token-verified streaming
@router.get("/storage/media/{file_path:path}")
async def get_storage_media(request: Request, file_path: str):
    return await _stream_media_core(request, file_path)


@router.get("/uploads/{file_path:path}")
async def get_uploads_media(request: Request, file_path: str):
    return await _stream_media_core(request, file_path)


@router.get("/api/media/{file_path:path}")
async def get_api_media(request: Request, file_path: str):
    return await _stream_media_core(request, file_path)


@router.get("/api/v1/media/{file_path:path}")
async def get_api_v1_media(request: Request, file_path: str):
    return await _stream_media_core(request, file_path)


@router.get("/api/cases/evidence/{file_path:path}")
async def get_cases_evidence(request: Request, file_path: str):
    return await _stream_media_core(request, file_path)


@router.get("/cases/evidence/{file_path:path}")
async def get_cases_evidence_alias(request: Request, file_path: str):
    return await _stream_media_core(request, file_path)


@router.get("/api/v1/complaint/evidence/{file_path:path}")
async def get_complaint_evidence(request: Request, file_path: str):
    return await _stream_media_core(request, file_path)


@router.get("/complaint/evidence/{file_path:path}")
async def get_complaint_evidence_alias(request: Request, file_path: str):
    return await _stream_media_core(request, file_path)


@router.get("/api/v1/panchanama/evidence/{file_path:path}")
async def get_panchanama_evidence(request: Request, file_path: str):
    return await _stream_media_core(request, file_path)


@router.get("/panchanama/evidence/{file_path:path}")
async def get_panchanama_evidence_alias(request: Request, file_path: str):
    return await _stream_media_core(request, file_path)


@router.get("/api/v1/inquest/evidence/{file_path:path}")
async def get_inquest_evidence(request: Request, file_path: str):
    return await _stream_media_core(request, file_path)


@router.get("/inquest/evidence/{file_path:path}")
async def get_inquest_evidence_alias(request: Request, file_path: str):
    return await _stream_media_core(request, file_path)


@router.get("/api/v1/witness/evidence/{file_path:path}")
async def get_witness_evidence(request: Request, file_path: str):
    return await _stream_media_core(request, file_path)


@router.get("/witness/evidence/{file_path:path}")
async def get_witness_evidence_alias(request: Request, file_path: str):
    return await _stream_media_core(request, file_path)


@router.get("/gs:/{file_path:path}")
async def get_gs_fallback(request: Request, file_path: str):
    return await _stream_media_core(request, file_path)


@router.get("/gs://{file_path:path}")
async def get_gs_double_fallback(request: Request, file_path: str):
    return await _stream_media_core(request, file_path)


@router.get("/api/v1/cases/evidence/{file_path:path}")
async def get_api_v1_cases_evidence(request: Request, file_path: str):
    return await _stream_media_core(request, file_path)


