import uvicorn
import subprocess
import sys
import os
import signal
import atexit
from app.core.config import settings

_pdf_proc = None


def start_pdf_service():
    """Start the Node.js PDF microservice as a subprocess."""
    global _pdf_proc
    pdf_dir = os.path.join(os.path.dirname(__file__), "pdf-service")
    if not os.path.isdir(pdf_dir):
        print("[PDF Service] Directory not found — skipping.", flush=True)
        return

    # Check if port is already in use (cross-platform) and recycle stale process
    try:
        import socket
        s = socket.socket()
        s.settimeout(0.5)
        s.connect(("127.0.0.1", 3001))
        s.close()
        # Recycle stale process on port 3001 so latest PDF generator code is always loaded
        if sys.platform == "win32":
            try:
                out = subprocess.check_output('netstat -ano | findstr :3001', shell=True, text=True)
                for line in out.strip().splitlines():
                    parts = line.strip().split()
                    if len(parts) >= 5 and "LISTENING" in parts:
                        pid = parts[-1]
                        subprocess.run(f"taskkill /F /PID {pid}", shell=True, capture_output=True)
            except Exception:
                pass
    except OSError:
        pass  # Port is free, safe to start

    node_exe = "node"
    try:
        _pdf_proc = subprocess.Popen(
            [node_exe, "index.js"],
            cwd=pdf_dir,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            creationflags=subprocess.CREATE_NEW_PROCESS_GROUP if sys.platform == "win32" else 0,
        )
        # Print first line of output so we can confirm startup
        first_line = _pdf_proc.stdout.readline().strip()
        print(f"[PDF Service] {first_line} (PID: {_pdf_proc.pid})", flush=True)
    except FileNotFoundError:
        print("[PDF Service] 'node' not found — install Node.js to enable PDF generation.", flush=True)
    except Exception as e:
        print(f"[PDF Service] Failed to start: {e}", flush=True)


def stop_pdf_service():
    """Terminate the PDF microservice on backend shutdown."""
    global _pdf_proc
    if _pdf_proc and _pdf_proc.poll() is None:
        print("[PDF Service] Stopping...", flush=True)
        if sys.platform == "win32":
            _pdf_proc.send_signal(signal.CTRL_BREAK_EVENT)
        else:
            _pdf_proc.terminate()
        try:
            _pdf_proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            _pdf_proc.kill()


if __name__ == "__main__":
    start_pdf_service()
    atexit.register(stop_pdf_service)
    uvicorn.run(
        "main:app",
        host=settings.BACKEND_HOST,
        port=settings.BACKEND_PORT,
        reload=True,
        log_level="info",
        access_log=True,
    )
