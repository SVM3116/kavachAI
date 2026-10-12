"""
main.py — KavachAI Production Backend Entry Point
FastAPI application with structured logging, security headers,
PDF service lifecycle management, and comprehensive health checks.
"""
import sys
import os
import asyncio
import socket
import logging
import time
import uuid
from contextlib import asynccontextmanager
from pathlib import Path

# Add backend root to Python module path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.core.config import settings
from app.core.database import init_db
from app.api.v1.complaint import router as complaint_router
from app.api.v1.auth_cases import router as auth_cases_router
from app.api.v1.meta import router as meta_router
from app.api.v1.panchanama import router as panchanama_router
from app.api.v1.inquest import router as inquest_router
from app.api.v1.witness import router as witness_router
from app.api.v1.media import router as media_router
from app.api.v1.audio_tasks import router as audio_tasks_router
from app.api.v1.monitoring import router as monitoring_router, perf_tracker
from app.core.log_streamer import setup_log_streamer

# ── Structured Logging Setup (Cloud Logging compatible) ─────────────────────
LOG_LEVEL = os.getenv("LOG_LEVEL", "INFO").upper()

# Configure kavachai logger without overriding uvicorn's access/error loggers
_log_handler = logging.StreamHandler(sys.stdout)
_log_handler.setFormatter(logging.Formatter(
    '{"timestamp":"%(asctime)s","severity":"%(levelname)s","logger":"%(name)s","message":"%(message)s"}',
    datefmt="%Y-%m-%dT%H:%M:%S"
))
_kavach_logger = logging.getLogger("kavachai")
_kavach_logger.setLevel(getattr(logging, LOG_LEVEL, logging.INFO))
_kavach_logger.addHandler(_log_handler)
_kavach_logger.propagate = False

logger = logging.getLogger("kavachai.main")
http_logger = logging.getLogger("kavachai.http")

# Application version
APP_VERSION = "2.1.0"

# Initialize clients (Vertex AI & Gemini API)
from config import initialize_clients
initialize_clients()

import subprocess

pdf_service_process = None


def _is_port_in_use(port: int) -> bool:
    """Cross-platform check — returns True if the TCP port is already bound."""
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.settimeout(0.3)
        return s.connect_ex(("127.0.0.1", port)) == 0


async def _wait_for_pdf_service(port: int, timeout: float = 10.0) -> bool:
    """Polls TCP port until PDF service is ready or timeout expires."""
    start = time.monotonic()
    while time.monotonic() - start < timeout:
        if _is_port_in_use(port):
            return True
        await asyncio.sleep(0.3)
    return False


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Unified startup/shutdown lifecycle — creates DB tables, seeds data, starts PDF service."""
    global pdf_service_process

    # --- STARTUP ---
    setup_log_streamer()
    logger.info("KavachAI backend starting", extra={"version": APP_VERSION, "environment": settings.ENVIRONMENT})

    # 1. Initialize Database (create all tables + seed role_permissions)
    try:
        await init_db()
        logger.info("Database initialized successfully")
    except Exception as e:
        logger.error("Database initialization failed", exc_info=True)

    # 2. Probe Shared PDF Microservice (REM-08 decoupled lifecycle)
    try:
        is_ready = await _wait_for_pdf_service(settings.PDF_SERVICE_PORT, timeout=2.0)
        if is_ready:
            logger.info("Shared PDF Microservice detected and ready on port %s", settings.PDF_SERVICE_PORT)
        else:
            logger.warning(
                "Shared PDF Microservice not responding on port %s (managed independently via start.sh or run.py)",
                settings.PDF_SERVICE_PORT
            )
    except Exception as e:
        logger.error("Error probing PDF microservice", exc_info=True)

    # 3. Audio Statement Self-Healing Service for historical records
    try:
        from app.core.audio_stream_service import heal_missing_statement_audios
        asyncio.create_task(heal_missing_statement_audios())
    except Exception as e:
        logger.warning(f"Could not spawn audio self-healing task: {e}")

    yield  # Application is running

    # --- SHUTDOWN ---
    # In accordance with REM-08, Gunicorn worker shutdown does NOT terminate the shared PDF service process.
    logger.info("KavachAI worker shutting down gracefully")


app = FastAPI(
    title="KavachAI - Police Station AI Assistant API",
    description="Production Backend for Karnataka Police Station AI Assistant",
    version=APP_VERSION,
    lifespan=lifespan,
    docs_url="/docs" if settings.ENVIRONMENT != "production" else None,
    redoc_url="/redoc" if settings.ENVIRONMENT != "production" else None,
)


# ── Security Headers Middleware ─────────────────────────────────────────────
@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    """Adds production security headers and request ID for trace correlation."""
    request_id = request.headers.get("X-Request-ID", str(uuid.uuid4()))
    start_perf = time.perf_counter()

    response: Response = await call_next(request)

    # Security headers
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["X-XSS-Protection"] = "1; mode=block"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(self), geolocation=()"

    # Request tracing
    response.headers["X-Request-ID"] = request_id

    # HSTS for production
    if settings.ENVIRONMENT == "production":
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"

    # Performance telemetry & Structured HTTP Access Logging (Cloud Logging compatible)
    try:
        duration_ms = round((time.perf_counter() - start_perf) * 1000, 2)
        perf_tracker.record_request(response.status_code, duration_ms)

        # Log real application events only (suppress internal monitoring dashboard polling noise)
        path = request.url.path
        is_static = any(path.endswith(ext) for ext in ('.png', '.jpg', '.jpeg', '.svg', '.ico', '.css', '.js', '.woff', '.woff2', '.map'))
        is_monitoring_poll = (path.startswith("/api/v1/monitoring") or path in ("/health", "/api/health")) and response.status_code < 500

        if not is_static and not is_monitoring_poll:
            client_ip = request.client.host if request.client else "-"
            log_msg = f"{request.method} {path} -> {response.status_code} ({duration_ms}ms) [{client_ip}]"
            if response.status_code >= 500:
                http_logger.error(log_msg)
            elif response.status_code >= 400:
                http_logger.warning(log_msg)
            else:
                http_logger.info(log_msg)
    except Exception:
        pass

    return response


# Enable CORS with explicit origins
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── REM-20: Global Error Sanitization Handlers ──────────────────────────────
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

@app.exception_handler(Exception)
async def global_unhandled_exception_handler(request: Request, exc: Exception):
    """
    REM-20: Global Fail-Closed Exception Sanitizer.
    Logs full diagnostic traceback server-side in secure Cloud Logging,
    while returning an opaque, safe error message to client with correlation ID.
    Never exposes internal stack traces, DB strings, file paths, or cloud credentials.
    """
    request_id = request.headers.get("X-Request-ID") or str(uuid.uuid4())
    logger.error(
        f"Unhandled Internal Server Error [Request-ID: {request_id}] on {request.method} {request.url.path}: {exc}",
        exc_info=True,
        extra={"request_id": request_id, "path": request.url.path, "method": request.method}
    )
    return JSONResponse(
        status_code=500,
        content={
            "detail": "An internal server error occurred. Please try again later.",
            "request_id": request_id
        },
        headers={"X-Request-ID": request_id}
    )

@app.exception_handler(StarletteHTTPException)
async def custom_http_exception_handler(request: Request, exc: StarletteHTTPException):
    """
    REM-20: Preserves semantic HTTP status codes (400, 401, 403, 404, 409, 413, 429, 500, 502, 503)
    while sanitizing internal error details to prevent leaking database internals,
    cloud API keys, local filesystem paths, or Python stack traces to clients.
    """
    request_id = request.headers.get("X-Request-ID") or str(uuid.uuid4())
    status_code = exc.status_code
    detail = exc.detail

    if status_code >= 500:
        leak_indicators = [
            "psycopg2", "asyncpg", "sqlalchemy", "password", "secret", "gcs://",
            "google.api_core", "google.auth", "gemini", "traceback", "syntaxerror",
            "operationalerror", "programmingerror", "table \"", "column \"", "select ", "insert into",
            "c:\\", "/usr/", "/app/", "line "
        ]
        detail_str = str(detail).lower()
        if any(indicator in detail_str for indicator in leak_indicators):
            logger.warning(
                f"Sanitizing sensitive detail in {status_code} response: {detail}",
                extra={"request_id": request_id, "path": request.url.path}
            )
            if status_code in (502, 503) or "gemini" in detail_str or "ai" in detail_str or "transcription" in detail_str:
                detail = "AI processing or upstream microservice temporarily unavailable. Please retry."
            else:
                detail = "An internal processing error occurred. Please try again later."

    return JSONResponse(
        status_code=status_code,
        content={"detail": detail},
        headers={"X-Request-ID": request_id}
    )

# Include API Routers
app.include_router(media_router)
app.include_router(complaint_router)
app.include_router(auth_cases_router)
app.include_router(meta_router)
app.include_router(panchanama_router)
app.include_router(inquest_router)
app.include_router(witness_router)
app.include_router(audio_tasks_router)
app.include_router(monitoring_router)

# Ensure Storage & Uploads directories exist
storage_dir = settings.UPLOAD_DIR
os.makedirs(storage_dir, exist_ok=True)
os.makedirs(settings.AUDIO_UPLOAD_DIR, exist_ok=True)
# SECURED: Static file directory mounts removed. All /storage/media and /uploads
# requests are routed through authenticated media_router requiring JWT token validation.


def _check_pdf_service_health() -> dict:
    """Synchronous check of PDF service process and port availability."""
    global pdf_service_process
    status = "unknown"
    pid = None

    if pdf_service_process:
        poll = pdf_service_process.poll()
        if poll is None:
            # Process is still running
            if _is_port_in_use(settings.PDF_SERVICE_PORT):
                status = "healthy"
            else:
                status = "process_alive_port_closed"
            pid = pdf_service_process.pid
        else:
            status = f"exited_code_{poll}"
    elif _is_port_in_use(settings.PDF_SERVICE_PORT):
        status = "external_instance"
    else:
        status = "not_running"

    return {"status": status, "port": settings.PDF_SERVICE_PORT, "pid": pid}


@app.get("/health")
@app.get("/api/health")
async def health_check():
    """GCP Health Probe — checks database, PDF service, and storage configuration."""
    from app.core.database import AsyncSessionLocal
    from sqlalchemy import text
    from fastapi.responses import JSONResponse

    is_healthy = True
    checks = {}

    # 1. Database check
    try:
        async with AsyncSessionLocal() as session:
            await session.execute(text("SELECT 1"))
        checks["database"] = "connected"
    except Exception as e:
        logger.warning("Health check: database probe failed", exc_info=True)
        checks["database"] = f"unreachable: {str(e)[:100]}"
        is_healthy = False

    # 2. PDF Service check
    pdf_health = _check_pdf_service_health()
    checks["pdf_service"] = pdf_health["status"]
    if pdf_health["status"] not in ("healthy", "external_instance"):
        # PDF service is optional for health — warn but don't fail
        logger.warning("Health check: PDF service not healthy", extra=pdf_health)

    # 3. Storage configuration check
    if settings.GCS_BUCKET_NAME:
        checks["storage"] = f"gcs:{settings.GCS_BUCKET_NAME}"
    else:
        checks["storage"] = "local_disk"
        if settings.ENVIRONMENT == "production":
            checks["storage_warning"] = "GCS not configured in production"
            is_healthy = False

    # 4. Required secrets check (Vertex AI ADC mode & JWT strength)
    checks["gemini_api"] = "vertex_ai_configured" if (getattr(settings, "GCP_PROJECT_ID", None) or settings.GEMINI_API_KEY) else "missing"
    raw_sec = (settings.SECRET_KEY or "").strip()
    sec_bytes = len(raw_sec.encode("utf-8"))
    lower_sec = raw_sec.lower()
    is_disallowed = (
        any(p in lower_sec for p in ("static_dev_secret_key", "changeme", "your_secret_key", "replace_with_secure_key", "default_jwt_secret"))
        or lower_sec in {"secret", "placeholder", "password"}
        or lower_sec.startswith("placeholder_")
    )
    if sec_bytes >= 32 and not is_disallowed:
        checks["jwt_secret"] = "configured"
    elif "static_dev_secret_key" in lower_sec:
        checks["jwt_secret"] = "using_default"
        if settings.is_production:
            is_healthy = False
    else:
        checks["jwt_secret"] = "insecure_or_empty"
        if settings.is_production:
            is_healthy = False

    status_code = 200 if is_healthy else 503
    return JSONResponse(
        status_code=status_code,
        content={
            "status": "healthy" if is_healthy else "unhealthy",
            "checks": checks,
            "version": APP_VERSION,
            "environment": settings.ENVIRONMENT,
            "timestamp": int(time.time())
        }
    )


# ── Serve React Frontend (SPA) ──────────────────────────────────────────────
# Mount the built React frontend. Must be AFTER all API routes.
STATIC_DIR = Path(__file__).parent / "static"
if STATIC_DIR.is_dir():
    from fastapi.responses import FileResponse

    # Serve static assets (JS, CSS, images)
    app.mount("/assets", StaticFiles(directory=STATIC_DIR / "assets"), name="static-assets")

    # SPA fallback: serve index.html for all non-API routes, return 404 for missing API routes
    @app.api_route("/{full_path:path}", methods=["GET", "POST", "PUT", "DELETE", "PATCH", "HEAD", "OPTIONS"])
    async def serve_spa(request: Request, full_path: str):
        """Serve React SPA for non-API routes; return 404 for missing API routes."""
        if full_path.startswith("api/") or full_path.startswith("storage/"):
            from fastapi import HTTPException
            raise HTTPException(status_code=404, detail=f"API route /{full_path} not found")
        if request.method != "GET":
            from fastapi import HTTPException
            raise HTTPException(status_code=405, detail="Method Not Allowed")
        file_path = STATIC_DIR / full_path
        if file_path.is_file():
            return FileResponse(file_path)
        return FileResponse(STATIC_DIR / "index.html")

    logger.info("frontend_mounted", extra={"json_fields": {"static_dir": str(STATIC_DIR)}})
else:
    logger.warning("no_frontend", extra={"json_fields": {"static_dir": str(STATIC_DIR), "reason": "directory not found"}})


if __name__ == "__main__":
    import uvicorn
    reload_mode = os.getenv("RELOAD", "false").lower() == "true"
    workers = int(os.getenv("UVICORN_WORKERS", "1"))
    uvicorn.run(
        "main:app",
        host=settings.BACKEND_HOST,
        port=settings.BACKEND_PORT,
        reload=reload_mode,
        workers=workers if not reload_mode else 1,
    )
