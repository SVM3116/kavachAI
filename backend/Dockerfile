# ─────────────────────────────────────────────────────────────────────────────
# KavachAI Backend — Production Dockerfile (Multi-Stage Build)
# Target: GCP Cloud Run (linux/amd64)
# ─────────────────────────────────────────────────────────────────────────────

# ═══════════════════════════════════════════════════════════════════════════════
# Stage 1: Builder — Install Python & Node dependencies (not in final image)
# ═══════════════════════════════════════════════════════════════════════════════
FROM python:3.11-slim AS builder

# Install build tools needed for native Python extensions (bcrypt, etc.)
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /build

# Install Python dependencies into a virtual environment
COPY requirements.txt .
RUN python -m venv /opt/venv && \
    /opt/venv/bin/pip install --no-cache-dir --upgrade pip && \
    /opt/venv/bin/pip install --no-cache-dir -r requirements.txt && \
    /opt/venv/bin/pip install --no-cache-dir gunicorn

# Install Node.js PDF microservice dependencies
COPY pdf-service/package*.json ./pdf-service/
# Copy patch script BEFORE npm ci so the postinstall hook can find it
COPY pdf-service/patch-fontkit.js ./pdf-service/patch-fontkit.js
RUN apt-get update && apt-get install -y --no-install-recommends nodejs npm && \
    cd pdf-service && npm ci --omit=dev 2>/dev/null || npm install --omit=dev && \
    rm -rf /var/lib/apt/lists/*


# ═══════════════════════════════════════════════════════════════════════════════
# Stage 2: Runtime — Minimal production image
# ═══════════════════════════════════════════════════════════════════════════════
FROM python:3.11-slim AS runtime

# Install ONLY runtime system dependencies (no build-essential)
RUN apt-get update && apt-get install -y --no-install-recommends \
    # Audio processing
    libsndfile1 \
    ffmpeg \
    # Node.js runtime (for PDF microservice)
    nodejs \
    # Health check
    curl \
    && rm -rf /var/lib/apt/lists/*

# Install DeepFilterNet v0.5.6 Linux binary for audio noise cleaning
# NOTE: The release asset is a DIRECT binary, NOT a tar.gz
RUN curl -fsSL https://github.com/Rikorose/DeepFilterNet/releases/download/v0.5.6/deep-filter-0.5.6-x86_64-unknown-linux-musl \
    -o /usr/local/bin/deep-filter && \
    chmod +x /usr/local/bin/deep-filter && \
    deep-filter --version && \
    echo "DeepFilterNet binary installed and verified OK"

# Pre-warm DeepFilterNet: run on a 1-second silent WAV to load models during build
# This ensures model weights are cached in /root/.cache before switching to appuser
RUN ffmpeg -f lavfi -i anullsrc=r=48000:cl=mono -t 1 /tmp/warmup.wav -y -loglevel quiet && \
    mkdir -p /tmp/df_warmup && \
    deep-filter -o /tmp/df_warmup /tmp/warmup.wav && \
    echo "DeepFilterNet warmup complete" && \
    rm -rf /tmp/warmup.wav /tmp/df_warmup

WORKDIR /app

# Copy Python virtual environment from builder
COPY --from=builder /opt/venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"

# Copy Node.js dependencies from builder
COPY --from=builder /build/pdf-service/node_modules ./pdf-service/node_modules/

# Copy application source (.dockerignore excludes bin/, *.exe, dev files)
COPY . .

# ─── Create non-root system user for security compliance ────────────────────
RUN addgroup --system appuser && adduser --system --group appuser && \
    mkdir -p /app/storage/media/audio /app/storage/media/documents /tmp/kavach_temp && \
    # Move DeepFilterNet model cache from /root to /app so appuser can access it
    mkdir -p /app/.cache && \
    if [ -d /root/.cache ]; then cp -r /root/.cache/. /app/.cache/; fi && \
    chown -R appuser:appuser /app /tmp/kavach_temp

# ─── Environment ──────────────────────────────────────────────────────────────
ENV PORT=8080 \
    BACKEND_HOST=0.0.0.0 \
    BACKEND_PORT=8080 \
    UVICORN_WORKERS=4 \
    RELOAD=false \
    ENVIRONMENT=production \
    LOG_LEVEL=INFO \
    PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    # Set HOME to /app so DeepFilterNet finds its cached model weights
    HOME=/app

USER appuser

EXPOSE 8080

# ─── Health check ─────────────────────────────────────────────────────────────
HEALTHCHECK --interval=30s --timeout=10s --start-period=15s --retries=3 \
    CMD curl -f http://localhost:8080/health || exit 1

# ─── Entrypoint ───────────────────────────────────────────────────────────────
CMD ["sh", "-c", "gunicorn main:app --bind 0.0.0.0:${PORT:-8080} --workers ${UVICORN_WORKERS:-4} --worker-class uvicorn.workers.UvicornWorker --timeout 120 --graceful-timeout 30 --keep-alive 5 --log-level info"]
