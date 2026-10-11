#!/bin/sh
set -e

# ==============================================================================
# KavachAI Production Entrypoint (REM-08)
# Decouples the Node.js PDF Microservice from Gunicorn worker lifecycles.
# Starts Node PDF service once as an independent background daemon,
# waits for readiness, and then executes Gunicorn with multi-worker support.
# ==============================================================================

PDF_PORT="${PDF_SERVICE_PORT:-3001}"
echo "[Entrypoint] Starting shared KavachAI PDF microservice on port $PDF_PORT..."

cd /app/pdf-service
node index.js &
PDF_PID=$!
cd /app

cleanup() {
    echo "[Entrypoint] Stopping PDF Microservice (PID: $PDF_PID)..."
    kill -TERM "$PDF_PID" 2>/dev/null || true
    wait "$PDF_PID" 2>/dev/null || true
    echo "[Entrypoint] Clean shutdown completed."
}
trap cleanup EXIT INT TERM

# Poll readiness for up to 15 seconds
echo "[Entrypoint] Awaiting PDF microservice TCP readiness on port $PDF_PORT..."
READY=0
for i in $(seq 1 30); do
    if curl -s "http://127.0.0.1:$PDF_PORT/health" >/dev/null 2>&1 || nc -z 127.0.0.1 "$PDF_PORT" >/dev/null 2>&1; then
        echo "[Entrypoint] PDF microservice is ready (PID: $PDF_PID)!"
        READY=1
        break
    fi
    sleep 0.5
done

if [ "$READY" -eq 0 ]; then
    echo "[Entrypoint] Warning: PDF microservice readiness check timed out; continuing..."
fi

# Run database migrations before starting gunicorn (fail-closed if migrations fail)
echo "[Entrypoint] Running database migrations (alembic upgrade head)..."
python migrate.py upgrade head
echo "[Entrypoint] Database migrations applied successfully."

echo "[Entrypoint] Executing Gunicorn with ${UVICORN_WORKERS:-4} workers..."
exec gunicorn main:app \
    --bind "0.0.0.0:${PORT:-8080}" \
    --workers "${UVICORN_WORKERS:-4}" \
    --worker-class uvicorn.workers.UvicornWorker \
    --timeout 120 \
    --graceful-timeout 30 \
    --keep-alive 5 \
    --log-level "${LOG_LEVEL:-info}"
