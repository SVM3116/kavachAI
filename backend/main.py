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
    logger.info("KavachAI backend starting", extra={"version": APP_VERSION, "environment": settings.ENVIRONMENT})

    # 1. Initialize Database (create all tables + seed role_permissions)
    try:
        await init_db()
        logger.info("Database initialized successfully")
    except Exception as e:
        logger.error("Database initialization failed", exc_info=True)

    # 2. Start PDF Microservice
    try:
        pdf_service_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "pdf-service")
        pdf_service_script = os.path.join(pdf_service_dir, "index.js")

        if os.path.exists(pdf_service_script):
            if _is_port_in_use(settings.PDF_SERVICE_PORT):
                logger.info("PDF service port already in use, skipping launch", extra={"port": settings.PDF_SERVICE_PORT})
            else:
                logger.info("Starting PDF Microservice", extra={"port": settings.PDF_SERVICE_PORT})
                env_copy = os.environ.copy()
                env_copy["PORT"] = str(settings.PDF_SERVICE_PORT)

                # Platform-aware process group flag
                extra_kwargs = {}
                if sys.platform == "win32":
                    extra_kwargs["creationflags"] = subprocess.CREATE_NEW_PROCESS_GROUP

                pdf_service_process = subprocess.Popen(
                    ["node", "index.js"],
                    cwd=pdf_service_dir,
                    stdout=subprocess.PIPE,
                    stderr=subprocess.PIPE,
                    text=True,
                    env=env_copy,
                    **extra_kwargs
                )

                # Wait for TCP readiness instead of blind sleep
                is_ready = await _wait_for_pdf_service(settings.PDF_SERVICE_PORT, timeout=10.0)
                if is_ready:
                    logger.info("PDF Microservice started and ready", extra={"pid": pdf_service_process.pid})
                else:
                    logger.warning("PDF Microservice started but readiness probe timed out", extra={"pid": pdf_service_process.pid})
        else:
            logger.warning("PDF Microservice script not found", extra={"path": pdf_service_script})
    except Exception as e:
        logger.error("Failed to start PDF microservice", exc_info=True)

    yield  # Application is running

    # --- SHUTDOWN ---
    if pdf_service_process:
        logger.info("Stopping PDF Microservice")
        try:
            pdf_service_process.terminate()
            pdf_service_process.wait(timeout=3.0)
        except Exception:
            try:
                pdf_service_process.kill()
            except Exception:
                pass
        logger.info("PDF Microservice stopped")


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

    return response


# Enable CORS with explicit origins
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include API Routers
app.include_router(media_router)
app.include_router(complaint_router)
app.include_router(auth_cases_router)
app.include_router(meta_router)
app.include_router(panchanama_router)
app.include_router(inquest_router)
app.include_router(witness_router)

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

    # 4. Required secrets check
    checks["gemini_api"] = "configured" if settings.GEMINI_API_KEY and "YOUR" not in settings.GEMINI_API_KEY else "missing"
    checks["jwt_secret"] = "configured" if "static_dev_secret_key" not in settings.SECRET_KEY else "using_default"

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
