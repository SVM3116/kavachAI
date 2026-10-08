"""
storage.py — KavachAI Unified Storage Manager
Production: Google Cloud Storage (GCS)
Development: Local disk fallback

In production (ENVIRONMENT=production), GCS_BUCKET_NAME must be set.
Local disk fallback is disabled in production to prevent data loss on ephemeral containers.
"""
import os
import io
import hashlib
import logging
import time
from pathlib import Path
from app.core.config import settings

logger = logging.getLogger("kavachai.storage")

# Maximum retry attempts for GCS operations
_GCS_MAX_RETRIES = 3
_GCS_RETRY_BASE_DELAY = 1.0  # seconds


def _is_production() -> bool:
    return settings.ENVIRONMENT.lower() == "production"


def _get_gcs_client():
    """Lazily initializes and returns a GCS client. Raises ImportError if not installed."""
    try:
        from google.cloud import storage
        return storage.Client()
    except ImportError:
        raise ImportError(
            "google-cloud-storage is not installed. "
            "Run: pip install google-cloud-storage>=2.14.0"
        )


class StorageManager:
    """Content-addressable storage using SHA-256 hashing.
    Production: Google Cloud Storage. Development: local disk."""

    BASE_STORAGE_DIR = settings.UPLOAD_DIR

    @classmethod
    def save_file(cls, file_bytes: bytes, subfolder: str = "audio", extension: str = "wav") -> str:
        """
        Saves file bytes to storage using content-addressable SHA-256 naming.
        Returns a relative URI (local) or gs:// URI (GCS).
        """
        if not file_bytes:
            return ""

        sha256_hash = hashlib.sha256(file_bytes).hexdigest()
        prefix = sha256_hash[:2]
        filename = f"{sha256_hash}.{extension.lstrip('.')}"

        # ── GCS Upload (Production) ──────────────────────────────────────
        if settings.GCS_BUCKET_NAME:
            return cls._save_to_gcs(file_bytes, subfolder, prefix, filename)

        # ── Production Safety Guard ──────────────────────────────────────
        if _is_production():
            raise RuntimeError(
                "[StorageManager] CRITICAL: GCS_BUCKET_NAME is not configured in production. "
                "Cannot save files to local disk on ephemeral Cloud Run containers. "
                "Set GCS_BUCKET_NAME environment variable."
            )

        # ── Local Disk Storage (Development Only) ────────────────────────
        return cls._save_to_local(file_bytes, subfolder, prefix, filename)

    @classmethod
    def _save_to_gcs(cls, file_bytes: bytes, subfolder: str, prefix: str, filename: str) -> str:
        """Uploads to GCS with retry logic. Raises on failure (never falls back to local)."""
        blob_path = f"media/{subfolder}/sha256/{prefix}/{filename}"
        last_err = None

        for attempt in range(_GCS_MAX_RETRIES):
            try:
                client = _get_gcs_client()
                bucket = client.bucket(settings.GCS_BUCKET_NAME)
                blob = bucket.blob(blob_path)

                if not blob.exists():
                    # Determine content type
                    ext = filename.rsplit(".", 1)[-1].lower()
                    content_types = {
                        "wav": "audio/wav", "mp3": "audio/mpeg", "webm": "audio/webm",
                        "m4a": "audio/mp4", "pdf": "application/pdf",
                        "jpg": "image/jpeg", "jpeg": "image/jpeg", "png": "image/png",
                    }
                    content_type = content_types.get(ext, "application/octet-stream")
                    blob.upload_from_string(file_bytes, content_type=content_type)
                    logger.info(
                        "File saved to GCS (WORM evidence object created)",
                        extra={"bucket": settings.GCS_BUCKET_NAME, "blob": blob_path, "size_bytes": len(file_bytes)}
                    )
                else:
                    # REM-17: WORM Write-Once Protection — existing blob is preserved without overwrite
                    logger.info(
                        "GCS evidence blob already exists; write-once WORM retained without overwrite",
                        extra={"bucket": settings.GCS_BUCKET_NAME, "blob": blob_path}
                    )
                return f"gs://{settings.GCS_BUCKET_NAME}/{blob_path}"

            except Exception as e:
                last_err = e
                wait = _GCS_RETRY_BASE_DELAY * (2 ** attempt)
                logger.warning(
                    "GCS upload failed, retrying",
                    extra={"attempt": attempt + 1, "max_retries": _GCS_MAX_RETRIES, "wait_sec": wait, "error": str(e)}
                )
                time.sleep(wait)

        logger.error("GCS upload failed after all retries", extra={"error": str(last_err), "blob": blob_path})
        raise RuntimeError(f"GCS upload failed after {_GCS_MAX_RETRIES} retries: {last_err}")

    @classmethod
    def _save_to_local(cls, file_bytes: bytes, subfolder: str, prefix: str, filename: str) -> str:
        """Saves to local disk (development only)."""
        local_dir = os.path.join(cls.BASE_STORAGE_DIR, subfolder, "sha256", prefix)
        os.makedirs(local_dir, exist_ok=True)
        local_filepath = os.path.join(local_dir, filename)

        if not os.path.exists(local_filepath):
            with open(local_filepath, "wb") as f:
                f.write(file_bytes)

        relative_uri = f"/storage/media/{subfolder}/sha256/{prefix}/{filename}"
        logger.info("File saved to local disk (dev mode)", extra={"path": relative_uri, "size_bytes": len(file_bytes)})
        return relative_uri

    @classmethod
    def resolve_file_path(cls, relative_uri: str) -> str:
        """
        Resolves a relative URI or filename to the physical disk file path.
        For GCS URIs (gs://), returns the URI unchanged — callers must use stream_download().
        """
        if not relative_uri:
            return ""

        # GCS URIs are returned as-is for the caller to handle
        if relative_uri.startswith("gs://"):
            return relative_uri

        # Direct path resolution for /storage/media/
        if "storage" in relative_uri:
            idx = relative_uri.find("storage")
            rel_sub = relative_uri[idx + len("storage"):].lstrip("/\\")
            if rel_sub.startswith("media"):
                rel_sub = rel_sub[len("media"):].lstrip("/\\")
            full_path = os.path.join(cls.BASE_STORAGE_DIR, rel_sub.replace("/", os.sep))
            if os.path.exists(full_path):
                return full_path

        filename = os.path.basename(relative_uri)

        # Check SHA-256 storage directory across subfolders
        if len(filename.split(".")[0]) == 64:
            prefix = filename[:2]
            for subfolder in ["complaint", "panchanama", "inquest", "audio", "documents", "images", "videos"]:
                sha_path = os.path.join(cls.BASE_STORAGE_DIR, subfolder, "sha256", prefix, filename)
                if os.path.exists(sha_path):
                    return sha_path

        # Subfolder direct fallback check
        for subfolder in ["complaint", "panchanama", "inquest", "audio", "documents", "images", "videos"]:
            legacy_path = os.path.join(cls.BASE_STORAGE_DIR, subfolder, filename)
            if os.path.exists(legacy_path):
                return legacy_path

        return ""

    @classmethod
    def stream_download(cls, uri: str) -> bytes:
        """Downloads file bytes from GCS or local disk."""
        if not uri:
            return b""

        if uri.startswith("gs://"):
            try:
                client = _get_gcs_client()
                # Parse gs://bucket/path
                parts = uri.replace("gs://", "").split("/", 1)
                bucket_name = parts[0]
                blob_path = parts[1] if len(parts) > 1 else ""
                bucket = client.bucket(bucket_name)
                blob = bucket.blob(blob_path)
                return blob.download_as_bytes()
            except Exception as e:
                logger.error("GCS download failed", extra={"uri": uri, "error": str(e)})
                raise

        # Local file
        resolved = cls.resolve_file_path(uri)
        if resolved and os.path.exists(resolved):
            with open(resolved, "rb") as f:
                return f.read()
        return b""

    @classmethod
    def is_permanent_evidence(cls, uri: str) -> bool:
        """
        Determines whether a URI represents permanent police evidence.
        Permanent evidence includes content-addressable SHA256 objects,
        finalized case media, documents, and permanent audio.
        Temporary scratch files (e.g. in /tmp, temp/, audio/temp/) are not permanent.
        """
        if not uri:
            return False
        clean = uri.replace("\\", "/").lower()
        if "/temp/" in clean or "/tmp/" in clean or "df_warmup" in clean:
            return False
        if "audio/permanent/" in clean or "/sha256/" in clean:
            return True
        if "/media/audio/" in clean or "/media/documents/" in clean or "/media/images/" in clean or "/media/videos/" in clean:
            return True
        if "storage/media/" in clean:
            return True
        return False

    @classmethod
    def delete_file(cls, uri: str, allow_permanent: bool = False) -> bool:
        """
        Deletes a file from GCS or local storage.
        Under REM-17 (WORM Evidence Retention), deletion of permanent police evidence
        is strictly prevented unless explicitly authorized (allow_permanent=True).
        Temporary scratch files and intermediate audio artifacts are cleaned up safely.
        """
        if not uri:
            return True

        # REM-17: WORM Retention Guard
        if not allow_permanent and cls.is_permanent_evidence(uri):
            logger.warning(
                "[WORM RETENTION] Deletion blocked for permanent evidence artifact",
                extra={"uri": uri}
            )
            return False

        # ── GCS Storage Deletion (Explicit gs:// URIs) ─────────────────────
        if uri.startswith("gs://"):
            try:
                client = _get_gcs_client()
                parts = uri.replace("gs://", "").split("/", 1)
                if len(parts) < 2:
                    return False
                bucket_name, blob_path = parts[0], parts[1]
                bucket = client.bucket(bucket_name)
                blob = bucket.blob(blob_path)
                if blob.exists():
                    blob.delete()
                    logger.info("Deleted GCS blob", extra={"bucket": bucket_name, "blob": blob_path})
                return True
            except Exception as e:
                logger.error("Failed to delete GCS blob", extra={"uri": uri, "error": str(e)})
                return False

        # ── GCS Storage Deletion (Relative Audio & Document URIs) ──────────
        if settings.GCS_BUCKET_NAME:
            try:
                client = _get_gcs_client()
                bucket = client.bucket(settings.GCS_BUCKET_NAME)
                filename = os.path.basename(uri)

                # Candidate GCS blob paths where audio/evidence files are stored
                candidate_paths = [
                    f"audio/permanent/{filename}",
                    f"audio/temp/{filename}",
                    f"media/audio/sha256/{filename[:2]}/{filename}" if len(filename) > 2 else f"media/audio/{filename}",
                    f"media/documents/sha256/{filename[:2]}/{filename}" if len(filename) > 2 else f"media/documents/{filename}",
                    uri.lstrip("/")
                ]

                deleted_any = False
                for b_path in candidate_paths:
                    try:
                        blob = bucket.blob(b_path)
                        if blob.exists():
                            blob.delete()
                            logger.info("Deleted GCS blob for relative URI", extra={"bucket": settings.GCS_BUCKET_NAME, "blob": b_path})
                            deleted_any = True
                    except Exception as be:
                        logger.warning("Error checking/deleting blob candidate", extra={"blob": b_path, "error": str(be)})

                if deleted_any:
                    return True
            except Exception as e:
                logger.error("Failed to delete GCS blob for relative URI", extra={"uri": uri, "error": str(e)})

        # ── Local Storage Deletion (Development Fallback) ──────────────────
        try:
            resolved = cls.resolve_file_path(uri)
            if resolved and os.path.exists(resolved):
                os.remove(resolved)
                logger.info("Deleted local file", extra={"path": resolved})
            return True
        except Exception as e:
            logger.error("Failed to delete local file", extra={"uri": uri, "error": str(e)})
            return False

    @classmethod
    def compress_wav_to_mp3(cls, wav_path_or_uri: str) -> str:
        """
        Compresses an uncompressed WAV file to a high-bitrate MP3 (128 kbps).
        Removes the original uncompressed WAV file after compression.
        Returns the updated relative URI of the compressed MP3 file.
        """
        if not wav_path_or_uri:
            return ""

        # Skip compression for GCS files (handled differently)
        if wav_path_or_uri.startswith("gs://"):
            return wav_path_or_uri

        physical_wav_path = cls.resolve_file_path(wav_path_or_uri)
        if not physical_wav_path or not os.path.exists(physical_wav_path):
            if os.path.isabs(wav_path_or_uri) and os.path.exists(wav_path_or_uri):
                physical_wav_path = wav_path_or_uri
            else:
                return wav_path_or_uri

        # If already an MP3, no compression needed
        if physical_wav_path.lower().endswith(".mp3"):
            return wav_path_or_uri

        mp3_path = os.path.splitext(physical_wav_path)[0] + ".mp3"

        # Resolve ffmpeg binary (from settings.FFMPEG_PATH or system PATH)
        ffmpeg_bin = getattr(settings, "FFMPEG_PATH", "ffmpeg") or "ffmpeg"
        if os.path.exists(ffmpeg_bin):
            ffmpeg_bin = os.path.abspath(ffmpeg_bin)

        try:
            wav_size_mb = os.path.getsize(physical_wav_path) / (1024 * 1024)
            cmd = [
                ffmpeg_bin, "-y", "-i", physical_wav_path,
                "-vn", "-ar", "44100", "-ac", "2", "-b:a", "128k",
                mp3_path
            ]
            import subprocess
            res = subprocess.run(cmd, capture_output=True, text=True, timeout=60)
            if res.returncode == 0 and os.path.exists(mp3_path) and os.path.getsize(mp3_path) > 1000:
                mp3_size_mb = os.path.getsize(mp3_path) / (1024 * 1024)
                logger.info(
                    "Post-transcription compression complete",
                    extra={"wav_mb": round(wav_size_mb, 2), "mp3_mb": round(mp3_size_mb, 2)}
                )

                # User specification: Uncompressed WAV file is not saved permanently.
                # Remove original WAV post-compression to save disk space,
                # ensuring only the converted MP3 file is retained and stored in the database.
                if os.path.exists(physical_wav_path):
                    try:
                        os.remove(physical_wav_path)
                        logger.info(
                            "Removed temporary WAV file post-compression; retained permanent MP3",
                            extra={"deleted_wav": physical_wav_path, "permanent_mp3": mp3_path}
                        )
                    except Exception as rm_err:
                        logger.warning(f"Could not remove WAV file post-compression: {rm_err}")

                # Build updated relative URI for permanent database storage
                if "storage" in wav_path_or_uri:
                    return os.path.splitext(wav_path_or_uri)[0] + ".mp3"
                else:
                    return mp3_path
            else:
                logger.warning("FFmpeg MP3 compression failed", extra={"returncode": res.returncode, "stderr": res.stderr[:200]})
                return wav_path_or_uri
        except Exception as e:
            logger.error("Could not compress WAV to MP3", extra={"error": str(e)})
            return wav_path_or_uri
