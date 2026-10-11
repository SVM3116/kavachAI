"""
log_streamer.py — In-Memory Ring Buffer Log Streamer for KavachAI
Captures application log records in an ultra-fast ring buffer (last 300 logs)
for live in-app inspection from the Developer Health & Monitoring Panel.
Zero external disk I/O, zero cloud logging egress cost.
"""
import logging
import datetime
from collections import deque
from typing import List, Dict, Any, Optional

class InMemoryLogBuffer:
    def __init__(self, maxlen: int = 300):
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
        return entry

    def get_logs(
        self,
        level: Optional[str] = None,
        search: Optional[str] = None,
        limit: int = 100
    ) -> List[Dict[str, Any]]:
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
                if term in log["message"].lower() or term in log["logger"].lower()
            ]

        # Return latest logs first
        results.reverse()
        return results[:limit]

    def get_stats(self) -> Dict[str, Any]:
        return {
            "total_buffered": len(self._buffer),
            "total_seen": self._counter,
            "error_count": self._error_count,
            "warning_count": self._warning_count,
        }

    def clear(self):
        self._buffer.clear()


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
    """Attaches the LogStreamHandler to root and kavachai loggers."""
    root_logger = logging.getLogger()
    if _stream_handler not in root_logger.handlers:
        root_logger.addHandler(_stream_handler)

    kavach_logger = logging.getLogger("kavachai")
    if _stream_handler not in kavach_logger.handlers:
        kavach_logger.addHandler(_stream_handler)
