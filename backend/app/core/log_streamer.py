"""
log_streamer.py — In-Memory Ring Buffer Log Streamer for KavachAI
Captures application log records in an ultra-fast ring buffer (last 300 logs)
for live in-app inspection from the Developer Health & Monitoring Panel.
Zero external disk I/O, zero cloud logging egress cost.
"""
import os
import json
import logging
import datetime
import tempfile
from collections import deque
from typing import List, Dict, Any, Optional

SHARED_LOG_FILE = os.path.join(tempfile.gettempdir(), "kavach_shared_logs.jsonl")

class InMemoryLogBuffer:
    def __init__(self, maxlen: int = 300):
        self._maxlen = maxlen
        self._buffer: deque = deque(maxlen=maxlen)
        self._counter: int = 0
        self._error_count: int = 0
        self._warning_count: int = 0

    def append(self, level: str, logger_name: str, message: str) -> Dict[str, Any]:
        self._counter += 1
        now_ist = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=5, minutes=30)))
        timestamp_str = now_ist.strftime("%Y-%m-%d %H:%M:%S")

        entry = {
            "id": self._counter,
            "timestamp": timestamp_str,
            "level": level.upper(),
            "logger": logger_name,
            "message": message[:1000] # Safe cap
        }

        if level.upper() in ("ERROR", "CRITICAL"):
            self._error_count += 1
        elif level.upper() in ("WARN", "WARNING"):
            self._warning_count += 1

        self._buffer.append(entry)

        # Multi-worker sync (shared across Gunicorn workers via tmpfs)
        try:
            with open(SHARED_LOG_FILE, "a", encoding="utf-8") as f:
                f.write(json.dumps(entry) + "\n")
            # Prune if too large (> 500 lines)
            if self._counter % 50 == 0 and os.path.exists(SHARED_LOG_FILE):
                try:
                    with open(SHARED_LOG_FILE, "r", encoding="utf-8") as f:
                        lines = f.readlines()
                    if len(lines) > 400:
                        with open(SHARED_LOG_FILE, "w", encoding="utf-8") as f:
                            f.writelines(lines[-self._maxlen:])
                except Exception:
                    pass
        except Exception:
            pass

        return entry

    def get_logs(
        self,
        level: Optional[str] = None,
        search: Optional[str] = None,
        limit: int = 120,
        order: str = "asc"
    ) -> List[Dict[str, Any]]:
        # Read from shared cross-worker log file if present, fallback to local buffer
        results = []
        if os.path.exists(SHARED_LOG_FILE):
            try:
                with open(SHARED_LOG_FILE, "r", encoding="utf-8") as f:
                    for line in f:
                        line = line.strip()
                        if line:
                            try:
                                results.append(json.loads(line))
                            except Exception:
                                pass
            except Exception:
                results = list(self._buffer)
        else:
            results = list(self._buffer)

        if not results:
            results = list(self._buffer)

        if level and level.upper() != "ALL":
            target_level = level.upper()
            if target_level == "WARN":
                target_level = "WARNING"
            results = [log for log in results if log["level"] == target_level]

        if search and search.strip():
            term = search.strip().lower()
            results = [
                log for log in results
                if term in log.get("message", "").lower() or term in log.get("logger", "").lower()
            ]

        # Slice the latest `limit` logs
        if len(results) > limit:
            results = results[-limit:]

        # Terminal style: "asc" puts oldest at top, newest at bottom (auto-scrolled to bottom)
        # "desc" puts newest at top
        if order.lower() == "desc":
            results.reverse()

        return results

    def get_stats(self) -> Dict[str, Any]:
        return {
            "total_buffered": len(self._buffer),
            "total_seen": self._counter,
            "error_count": self._error_count,
            "warning_count": self._warning_count,
        }

    def clear(self):
        self._buffer.clear()
        try:
            if os.path.exists(SHARED_LOG_FILE):
                with open(SHARED_LOG_FILE, "w", encoding="utf-8") as f:
                    f.truncate(0)
        except Exception:
            pass


# Global in-memory log buffer instance
log_buffer = InMemoryLogBuffer(maxlen=300)


class LogStreamHandler(logging.Handler):
    """Logging handler that diverts application records to the in-memory buffer."""
    def emit(self, record: logging.LogRecord):
        try:
            msg = self.format(record)
            log_buffer.append(
                level=record.levelname,
                logger_name=record.name,
                message=msg
            )
        except Exception:
            self.handleError(record)


# Pre-configured stream handler instance
_stream_handler = LogStreamHandler()
_stream_handler.setFormatter(logging.Formatter('%(message)s'))


def setup_log_streamer():
    """Attaches the LogStreamHandler to kavachai logger tree and server loggers without duplicate emissions."""
    kavach_logger = logging.getLogger("kavachai")
    if _stream_handler not in kavach_logger.handlers:
        kavach_logger.addHandler(_stream_handler)

    # Server error loggers
    for name in ["uvicorn.error", "gunicorn.error"]:
        lg = logging.getLogger(name)
        if _stream_handler not in lg.handlers:
            lg.addHandler(_stream_handler)


# Auto-hook on module import
setup_log_streamer()
