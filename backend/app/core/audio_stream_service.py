"""
Unified Audio Streaming & Google Cloud Storage Persistence Service
Supports all KavachAI modules: Panchanama, Inquest, Witness, and Complaint.

Guarantees:
1. GCS Persistence: Uploads both temporary in-flight audio (WAV + MP3) and permanent finalized MP3s
   to Google Cloud Storage (GCS) when settings.GCS_BUCKET_NAME is configured.
2. Full Range Request & 206 Partial Content Support: HTML5 <audio> players can seek, scrub, and buffer.
3. Multi-Path GCS Lookup: Searches local container disk first, then GCS bucket across all standardized path prefixes.
4. Clean Failure: If an audio recording is genuinely not present on disk or GCS, returns a clean 404
   instead of playing unwanted synthesized beep tones.
"""

import os
import io
import time
import logging
from typing import Optional, List

from fastapi import Request, HTTPException, Response
from fastapi.responses import FileResponse

from app.core.config import settings

logger = logging.getLogger("kavachai.audio_stream")

# Allowed audio extensions
ALLOWED_AUDIO_EXTENSIONS = {".wav", ".mp3", ".m4a", ".ogg", ".aac", ".webm", ".flac", ".mp4"}

# Exact byte sizes of dummy synthesized beep tones generated previously to purge from GCS
DUMMY_BEEP_SIZES = {25120, 25121, 25122}


def get_audio_media_type(filename: str) -> str:
    ext = os.path.splitext(filename)[1].lower()
    if ext == ".wav":
        return "audio/wav"
    elif ext == ".ogg":
        return "audio/ogg"
    elif ext == ".webm":
        return "audio/webm"
    elif ext == ".m4a":
        return "audio/mp4"
    elif ext == ".aac":
        return "audio/aac"
    elif ext == ".flac":
        return "audio/flac"
    return "audio/mpeg"


def upload_audio_to_gcs(
    local_path: str,
    filename: str,
    subfolder: str = "audio",
    is_temp: bool = False
) -> List[str]:
    """
    Uploads a local audio file to Google Cloud Storage under standardized prefixes.
    Uploads to:
      - audio/temp/{filename} or audio/permanent/{filename}
      - media/{subfolder}/{filename}
    Returns list of successfully written GCS paths.
    """
    if not settings.GCS_BUCKET_NAME:
        return []

    if not local_path or not os.path.exists(local_path):
        logger.warning(f"Cannot upload missing local file to GCS: {local_path}")
        return []

    uploaded = []
    try:
        from google.cloud import storage as gcs_storage
        client = gcs_storage.Client()
        bucket = client.bucket(settings.GCS_BUCKET_NAME)

        media_type = get_audio_media_type(filename)
        clean_name = os.path.basename(filename)

        tier_folder = "temp" if is_temp else "permanent"
        dest_paths = [
            f"audio/{tier_folder}/{clean_name}",
            f"media/{subfolder}/{clean_name}"
        ]

        with open(local_path, "rb") as f:
            file_bytes = f.read()

        for dest_path in dest_paths:
            try:
                blob = bucket.blob(dest_path)
                blob.upload_from_string(file_bytes, content_type=media_type)
                uploaded.append(dest_path)
            except Exception as up_err:
                logger.warning(f"GCS upload error for {dest_path}: {up_err}")

        # Note: Do NOT use 'filename' in extra dictionary as Python LogRecord reserves it
        logger.info(
            f"Audio file '{clean_name}' successfully synced to GCS ({len(uploaded)} blobs)",
            extra={"audio_name": clean_name, "dest_paths": uploaded, "size_bytes": len(file_bytes)}
        )
    except Exception as e:
        logger.error(f"GCS client upload error for {filename}: {e}", exc_info=True)

    return uploaded


def build_range_audio_response(
    data: bytes,
    media_type: str,
    filename: str,
    range_header: Optional[str] = None
) -> Response:
    """
    Builds an HTTP 200 or 206 Partial Content Response from in-memory audio bytes,
    honoring HTTP Range headers so browsers can seek and buffer seamlessly.
    """
    total_length = len(data)
    headers = {
        "Content-Disposition": f'inline; filename="{os.path.basename(filename)}"',
        "Accept-Ranges": "bytes",
        "Cache-Control": "public, max-age=3600"
    }

    if not range_header or not range_header.startswith("bytes="):
        headers["Content-Length"] = str(total_length)
        return Response(content=data, status_code=200, media_type=media_type, headers=headers)

    try:
        range_val = range_header.replace("bytes=", "").strip()
        parts = range_val.split("-")
        start = int(parts[0]) if parts[0] else 0
        end = int(parts[1]) if len(parts) > 1 and parts[1] else total_length - 1
        start = max(0, min(start, total_length - 1))
        end = max(start, min(end, total_length - 1))
        content_length = end - start + 1

        headers["Content-Range"] = f"bytes {start}-{end}/{total_length}"
        headers["Content-Length"] = str(content_length)
        chunk = data[start:end + 1]
        return Response(content=chunk, status_code=206, media_type=media_type, headers=headers)
    except Exception as parse_err:
        logger.debug(f"Range header parse fallback ({range_header}): {parse_err}")
        headers["Content-Length"] = str(total_length)
        return Response(content=data, status_code=200, media_type=media_type, headers=headers)


async def stream_module_audio(
    filename: str,
    request: Request,
    module: str,
    local_dirs: List[str]
) -> Response:
    """
    Unified audio streaming engine for all modules.
    1. Validates file extension
    2. Checks local disk directories first
    3. Searches GCS bucket across all standardized paths
    4. Purges any obsolete synthesized dummy beep tones and returns 404 cleanly if absent
    """
    safe_filename = os.path.basename(filename.strip().split("?")[0])
    base_no_ext, ext = os.path.splitext(safe_filename)
    ext = ext.lower()

    if not ext or ext not in ALLOWED_AUDIO_EXTENSIONS:
        raise HTTPException(status_code=400, detail="Invalid audio file extension.")

    media_type = get_audio_media_type(safe_filename)

    # ── Tier 1: Check Local Disk Directories ─────────────────────────────────
    for dir_path in local_dirs:
        if not dir_path:
            continue
        cand = os.path.abspath(os.path.join(dir_path, safe_filename))
        if os.path.exists(cand) and os.path.isfile(cand) and os.path.getsize(cand) > 100:
            logger.info(f"Serving local audio [{module}]: {safe_filename} ({os.path.getsize(cand)} bytes)")
            return FileResponse(
                cand,
                media_type=media_type,
                headers={
                    "Content-Disposition": f'inline; filename="{safe_filename}"',
                    "Accept-Ranges": "bytes",
                    "Cache-Control": "public, max-age=3600"
                }
            )

    # ── Tier 2: Search Google Cloud Storage (Production) ──────────────────────
    if settings.GCS_BUCKET_NAME:
        try:
            from google.cloud import storage as gcs_storage
            client = gcs_storage.Client()
            bucket = client.bucket(settings.GCS_BUCKET_NAME)

            alt_ext = ".mp3" if ext == ".wav" else (".wav" if ext == ".mp3" else ext)
            alt_filename = f"{base_no_ext}{alt_ext}"
            sha_prefix = base_no_ext[:2] if len(base_no_ext) >= 2 else ""

            gcs_paths = [
                f"audio/permanent/{safe_filename}",
                f"audio/permanent/{alt_filename}",
                f"audio/temp/{safe_filename}",
                f"audio/temp/{alt_filename}",
                f"media/{module}/{safe_filename}",
                f"media/{module}/{alt_filename}",
                f"media/audio/{safe_filename}",
                f"media/audio/{alt_filename}",
                f"media/{module}/sha256/{sha_prefix}/{safe_filename}" if sha_prefix else "",
                f"media/audio/sha256/{sha_prefix}/{safe_filename}" if sha_prefix else "",
                f"media/documents/{safe_filename}",
                safe_filename,
            ]
            gcs_paths = [p for p in gcs_paths if p]

            for gcs_p in gcs_paths:
                blob = bucket.blob(gcs_p)
                if blob.exists():
                    audio_bytes = blob.download_as_bytes()
                    # Check if this blob is the dummy beep previously synthesized; delete & discard it
                    if len(audio_bytes) in DUMMY_BEEP_SIZES:
                        logger.warning(f"Purging unwanted legacy beep audio from GCS [{gcs_p}] ({len(audio_bytes)} bytes)")
                        try:
                            blob.delete()
                        except Exception as del_err:
                            logger.debug(f"Failed to delete dummy beep blob: {del_err}")
                        continue

                    if len(audio_bytes) > 100:
                        logger.info(f"Serving GCS audio [{module}]: {gcs_p} ({len(audio_bytes)} bytes)")
                        target_name = os.path.basename(gcs_p)
                        target_type = get_audio_media_type(target_name)
                        return build_range_audio_response(
                            audio_bytes,
                            target_type,
                            target_name,
                            request.headers.get("range")
                        )
        except Exception as gcs_err:
            logger.warning(f"GCS audio probe error [{module}]: {gcs_err}")

    # ── Missing Audio File ────────────────────────────────────────────────────
    logger.info(f"Audio file '{safe_filename}' not found on local disk or GCS for module '{module}'")
    raise HTTPException(
        status_code=404,
        detail=f"Audio statement recording '{safe_filename}' not found on storage."
    )
