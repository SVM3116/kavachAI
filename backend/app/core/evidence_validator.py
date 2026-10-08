"""
evidence_validator.py — Digital Evidence File Validation & Magic-Byte Verification
Governing Standards: ISO/IEC 27037 Digital Evidence Handling & KSP Evidence Guidelines.

Enforces:
1. Maximum upload file size (50 MB strict cap with bounded streaming).
2. Deep magic-byte file signature validation to prevent extension spoofing (e.g. .exe -> .pdf).
3. Prohibition of executable binaries, scripts, and dangerous file formats.
4. Retention of all legitimate police workstation media types (Images, Audio, Video, Documents).
"""
import os
from typing import Tuple, Optional
from fastapi import HTTPException, UploadFile

# Strict 50 MB ceiling (REM-15)
MAX_EVIDENCE_SIZE_BYTES = 50 * 1024 * 1024  # 50 MB
CHUNK_SIZE_BYTES = 64 * 1024               # 64 KB streaming buffer

# Prohibited dangerous extensions
DANGEROUS_EXTENSIONS = {
    ".exe", ".dll", ".so", ".bin", ".elf", ".sh", ".bash", ".bat", ".cmd",
    ".ps1", ".vbs", ".vbe", ".js", ".jse", ".wsf", ".wsh", ".msc", ".jar",
    ".scr", ".pif", ".cpl", ".hta", ".reg", ".py", ".pyw", ".rb", ".php",
    ".jsp", ".asp", ".aspx", ".cgi", ".pl"
}

# Supported categories and extensions
ALLOWED_EXTENSIONS_BY_CATEGORY = {
    "images": {".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp", ".tiff", ".svg"},
    "documents": {".pdf", ".txt", ".doc", ".docx", ".rtf", ".odt", ".csv", ".json"},
    "videos": {".mp4", ".mkv", ".avi", ".mov", ".webm", ".m4v", ".3gp", ".wmv"},
    "audio": {".mp3", ".wav", ".m4a", ".aac", ".ogg", ".flac", ".wma", ".webm"}
}

ALL_ALLOWED_EXTENSIONS = (
    ALLOWED_EXTENSIONS_BY_CATEGORY["images"] |
    ALLOWED_EXTENSIONS_BY_CATEGORY["documents"] |
    ALLOWED_EXTENSIONS_BY_CATEGORY["videos"] |
    ALLOWED_EXTENSIONS_BY_CATEGORY["audio"]
)


def validate_magic_bytes(file_bytes: bytes, filename: str) -> Tuple[bool, str, str]:
    """
    Validates magic bytes / header signatures for uploaded files.
    Returns: (is_valid: bool, category: str, detail_message: str)
    """
    if not file_bytes:
        return False, "", "Empty file bytes."

    ext = os.path.splitext(filename)[1].lower()

    # Reject dangerous extensions immediately
    if ext in DANGEROUS_EXTENSIONS:
        return False, "", f"File extension '{ext}' is dangerous and strictly prohibited."

    if ext not in ALL_ALLOWED_EXTENSIONS:
        return False, "", f"File extension '{ext}' is not a recognized evidence format."

    header = file_bytes[:32]

    # Explicit ban on Windows Executable (MZ) & Linux ELF
    if header.startswith(b"MZ"):
        return False, "", "Executable binary disguised as evidence is strictly prohibited (MZ signature detected)."
    if header.startswith(b"\x7fELF"):
        return False, "", "Linux ELF executable disguised as evidence is strictly prohibited."
    if header.startswith(b"\xca\xfe\xba\xbe"):
        return False, "", "Java class binary disguised as evidence is strictly prohibited."

    # ── PDF Validation ────────────────────────────────────────────────────────
    if ext == ".pdf":
        if header.startswith(b"%PDF-"):
            return True, "documents", "Valid PDF document"
        return False, "documents", "File content does not match declared PDF signature (%PDF- missing)."

    # ── Images Validation ─────────────────────────────────────────────────────
    if ext in [".jpg", ".jpeg"]:
        if header.startswith(b"\xff\xd8\xff"):
            return True, "images", "Valid JPEG image"
        return False, "images", "File content does not match declared JPEG image signature."

    if ext == ".png":
        if header.startswith(b"\x89PNG\r\n\x1a\n"):
            return True, "images", "Valid PNG image"
        return False, "images", "File content does not match declared PNG image signature."

    if ext == ".webp":
        if header.startswith(b"RIFF") and b"WEBP" in header[8:16]:
            return True, "images", "Valid WebP image"
        return False, "images", "File content does not match declared WebP image signature."

    if ext == ".gif":
        if header.startswith(b"GIF87a") or header.startswith(b"GIF89a"):
            return True, "images", "Valid GIF image"
        return False, "images", "File content does not match declared GIF image signature."

    if ext == ".bmp":
        if header.startswith(b"BM"):
            return True, "images", "Valid BMP image"
        return False, "images", "File content does not match declared BMP image signature."

    # ── Audio Validation ──────────────────────────────────────────────────────
    if ext == ".wav":
        if header.startswith(b"RIFF") and b"WAVE" in header[8:16]:
            return True, "audio", "Valid WAV audio"
        return False, "audio", "File content does not match declared WAV audio signature."

    if ext == ".mp3":
        # ID3 tag or MPEG sync word (\xff\xfb, \xff\xf3, \xff\xf2, \xff\xe3)
        if header.startswith(b"ID3") or (len(header) >= 2 and header[0] == 0xFF and (header[1] & 0xE0) == 0xE0):
            return True, "audio", "Valid MP3 audio"
        return False, "audio", "File content does not match declared MP3 audio signature."

    if ext == ".ogg":
        if header.startswith(b"OggS"):
            return True, "audio", "Valid OGG container"
        return False, "audio", "File content does not match declared OGG container signature."

    if ext == ".flac":
        if header.startswith(b"fLaC"):
            return True, "audio", "Valid FLAC audio"
        return False, "audio", "File content does not match declared FLAC audio signature."

    if ext in [".m4a", ".aac"]:
        # ISO container with ftyp or ADTS sync (\xff\xf1 or \xff\xf9)
        if b"ftyp" in header[4:16] or (len(header) >= 2 and header[0] == 0xFF and (header[1] & 0xF6) == 0xF0):
            return True, "audio", "Valid M4A/AAC audio"
        return False, "audio", "File content does not match declared M4A/AAC audio signature."

    # ── Video Validation ──────────────────────────────────────────────────────
    if ext in [".mp4", ".mov", ".m4v", ".3gp"]:
        if b"ftyp" in header[4:16] or b"moov" in header[4:16]:
            return True, "videos", "Valid MP4/MOV video"
        return False, "videos", "File content does not match declared MP4 video signature."

    if ext in [".webm", ".mkv"]:
        # Matroska EBML signature
        if header.startswith(b"\x1a\x45\xdf\xa3"):
            cat = "audio" if "audio" in filename.lower() else "videos"
            return True, cat, "Valid Matroska/WebM container"
        return False, "videos", "File content does not match declared WebM/MKV container signature."

    if ext == ".avi":
        if header.startswith(b"RIFF") and b"AVI " in header[8:16]:
            return True, "videos", "Valid AVI video"
        return False, "videos", "File content does not match declared AVI video signature."

    # ── Text / Documents Validation ───────────────────────────────────────────
    if ext in [".txt", ".csv", ".json"]:
        # Ensure no binary null characters in plain text
        sample = file_bytes[:2048]
        if b"\x00" in sample:
            return False, "documents", "Binary control characters detected in plain text document."
        return True, "documents", "Valid plain text document"

    if ext in [".docx", ".xlsx", ".pptx", ".odt"]:
        # ZIP container header
        if header.startswith(b"PK\x03\x04"):
            return True, "documents", "Valid OpenDocument/Office container"
        return False, "documents", "File content does not match declared Office document signature."

    if ext in [".doc"]:
        # OLECF Compound File Binary format
        if header.startswith(b"\xd0\xcf\x11\xe0"):
            return True, "documents", "Valid legacy Word document"
        return False, "documents", "File content does not match declared Word document signature."

    # Fallback for other allowed extensions
    for category, exts in ALLOWED_EXTENSIONS_BY_CATEGORY.items():
        if ext in exts:
            return True, category, f"Permitted format ({ext})"

    return False, "", f"File extension '{ext}' could not be verified."


async def read_and_validate_evidence_upload(file: UploadFile) -> Tuple[bytes, str, str, str]:
    """
    Safely reads an uploaded evidence file with strict 50 MB bounded streaming
    and validates its magic-byte signature.

    Returns:
        (file_bytes, safe_filename, extension, category)

    Raises:
        HTTPException(400) if file exceeds 50 MB or signature check fails.
    """
    if not file or not file.filename:
        raise HTTPException(status_code=400, detail="Missing required evidence file or filename.")

    filename = os.path.basename(file.filename.strip())
    ext = os.path.splitext(filename)[1].lower().lstrip(".")

    total_read = 0
    chunks = []

    while True:
        chunk = await file.read(CHUNK_SIZE_BYTES)
        if not chunk:
            break
        total_read += len(chunk)
        if total_read > MAX_EVIDENCE_SIZE_BYTES:
            raise HTTPException(
                status_code=400,
                detail=f"Evidence file exceeds maximum permitted upload limit of 50 MB (read {round(total_read/1024/1024, 2)} MB)."
            )
        chunks.append(chunk)

    if total_read == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty (0 bytes).")

    file_bytes = b"".join(chunks)

    is_valid, category, detail = validate_magic_bytes(file_bytes, filename)
    if not is_valid:
        raise HTTPException(
            status_code=400,
            detail=f"File validation failed: {detail}"
        )

    return file_bytes, filename, ext, category
