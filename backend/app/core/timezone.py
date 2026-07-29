"""
Kavach AI - Indian Standard Time (IST) Utility — SINGLE SOURCE OF TRUTH
=======================================================================

PostgreSQL columns are TIMESTAMP WITHOUT TIME ZONE (naive datetimes).
- DB Writes: Use now_ist_naive() -> naive IST datetime (no tzinfo), safe for asyncpg/Postgres.
- DB Reads: format_display() formats naive IST directly or converts aware UTC to IST.
- Result: 100% accurate IST timestamp matching TopNavbar clock everywhere.
"""
from datetime import datetime, timezone, timedelta

IST = timezone(timedelta(hours=5, minutes=30))

_DATE_FMT  = "%d %b %Y"         # 26 Jul 2026
_FULL_FMT  = "%d %b %Y, %H:%M"  # 26 Jul 2026, 18:51
_STAMP_FMT = "%d-%m-%Y %H:%M"   # 26-07-2026 18:51


def now_ist_naive():
    """Current IST datetime as NAIVE object (no tzinfo).
    Safe for PostgreSQL TIMESTAMP WITHOUT TIME ZONE columns."""
    return datetime.now(IST).replace(tzinfo=None)


def now_ist():
    """Current IST datetime (aware)."""
    return datetime.now(IST)


def now_utc():
    """Current UTC datetime (aware)."""
    return datetime.now(timezone.utc)


def format_display(dt, fmt=_FULL_FMT):
    """Format any stored DB datetime to IST string (matches TopNavbar)."""
    if dt is None:
        return now_display()
    
    if isinstance(dt, str):
        return dt

    # If datetime has tzinfo (e.g. UTC from aware sources), convert to IST
    if hasattr(dt, 'tzinfo') and dt.tzinfo is not None:
        dt = dt.astimezone(IST)
        
    return dt.strftime(fmt)


def format_display_date(dt):
    """IST date only. e.g. '26 Jul 2026'"""
    return format_display(dt, _DATE_FMT)


def format_display_stamp(dt):
    """IST stamp for footers. e.g. '26-07-2026 18:51'"""
    return format_display(dt, _STAMP_FMT)


def now_display():
    """Current IST as a formatted string — matches TopNavbar clock exactly.
    e.g. '26 Jul 2026, 18:51'"""
    return datetime.now(IST).strftime(_FULL_FMT)


# ── Legacy aliases so all existing imports keep working ───────────────────
format_ist       = format_display
format_ist_date  = format_display_date
format_ist_stamp = format_display_stamp
now_ist_str      = now_display
